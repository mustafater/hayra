#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token, Address, BytesN, Env, Symbol, Vec,
};

const DAY: u64 = 86400;

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub asset: Address,
    pub charity: Address,
    pub admin: Address,
    pub reviewer: Address,
}

#[contracttype]
#[derive(Clone)]
pub struct Record {
    pub donor: Address,
    pub amount: i128,
    pub plan: Vec<(Address, i128)>,
    pub consent: BytesN<32>,
    pub state: Symbol,
    pub due: u64,
    pub expires: u64,
    pub appeal: u64,
    pub proof: Option<BytesN<32>>,
    pub report: Option<BytesN<32>>,
}

#[contract]
pub struct Escrow;

fn config(e: &Env) -> Config {
    e.storage()
        .instance()
        .get(&symbol_short!("config"))
        .unwrap()
}
fn read(e: &Env, id: &BytesN<32>) -> Record {
    e.storage().persistent().get(id).unwrap()
}
fn save(e: &Env, id: &BytesN<32>, r: &Record) {
    e.storage().persistent().set(id, r);
    let ttl = e.storage().max_ttl();
    e.storage().persistent().extend_ttl(id, ttl / 2, ttl);
    e.storage().instance().extend_ttl(ttl / 2, ttl);
    #[allow(deprecated)]
    e.events()
        .publish((symbol_short!("escrow"), id.clone()), r.state.clone());
}
fn validate(e: &Env, r: &Record) {
    let c = config(e);
    assert!(
        r.amount > 0 && r.amount <= 9_999_999_999_999 && !r.plan.is_empty() && r.plan.len() <= 12
    );
    assert!(r.donor != c.admin && r.donor != c.reviewer && r.donor != c.charity);
    let mut sum = 0i128;
    let mut seen = Vec::new(e);
    for (to, value) in r.plan.iter() {
        assert!(
            value > 0
                && to != r.donor
                && to != c.charity
                && to != c.admin
                && to != c.reviewer
                && to != e.current_contract_address()
                && !seen.contains(&to)
        );
        seen.push_back(to);
        sum = sum.checked_add(value).unwrap();
    }
    assert_eq!(sum, r.amount);
}
fn send(e: &Env, to: &Address, amount: i128) {
    token::Client::new(e, &config(e).asset).transfer(&e.current_contract_address(), to, &amount);
}
fn payment(e: &Env, id: &BytesN<32>, recipient: &Address, amount: i128, deadline: u64) -> Record {
    let r = read(e, id);
    let c = config(e);
    assert!(r.donor != c.admin && *recipient == c.charity && amount == r.amount);
    assert!(
        r.state == symbol_short!("held") && deadline == r.due && e.ledger().timestamp() < deadline
    );
    r
}
#[contractimpl]
impl Escrow {
    pub fn __constructor(e: Env, c: Config) {
        assert!(c.admin != c.reviewer && c.admin != c.charity && c.charity != c.reviewer);
        e.storage().instance().set(&symbol_short!("config"), &c);
    }
    pub fn settings(e: Env) -> Config {
        config(&e)
    }
    pub fn create_donation(
        e: Env,
        id: BytesN<32>,
        donor: Address,
        amount: i128,
        plan: Vec<(Address, i128)>,
        consent: BytesN<32>,
    ) {
        donor.require_auth();
        assert!(donor != config(&e).admin);
        assert!(!e.storage().persistent().has(&id));
        let r = Record {
            donor,
            amount,
            plan,
            consent,
            state: symbol_short!("draft"),
            due: 0,
            expires: 0,
            appeal: 0,
            proof: None,
            report: None,
        };
        validate(&e, &r);
        save(&e, &id, &r);
    }
    pub fn update_beneficiaries(
        e: Env,
        id: BytesN<32>,
        plan: Vec<(Address, i128)>,
        consent: BytesN<32>,
    ) {
        let mut r = read(&e, &id);
        r.donor.require_auth();
        assert!(r.state == symbol_short!("draft"));
        r.plan = plan;
        r.consent = consent;
        validate(&e, &r);
        save(&e, &id, &r);
    }
    pub fn deposit(e: Env, id: BytesN<32>, consent: BytesN<32>, amount: i128) {
        let mut r = read(&e, &id);
        r.donor.require_auth();
        assert!(r.state == symbol_short!("draft") && r.consent == consent && r.amount == amount);
        r.due = e.ledger().timestamp() + 30 * DAY;
        r.expires = r.due + 30 * DAY;
        r.state = symbol_short!("held");
        save(&e, &id, &r);
        token::Client::new(&e, &config(&e).asset).transfer(
            &r.donor,
            &e.current_contract_address(),
            &amount,
        );
    }
    // Both wallets authorize the complete, identical payment tuple in separate calls.
    pub fn evidence(
        e: Env,
        id: BytesN<32>,
        proof: BytesN<32>,
        recipient: Address,
        amount: i128,
        deadline: u64,
    ) {
        config(&e).admin.require_auth();
        let mut r = payment(&e, &id, &recipient, amount, deadline);
        r.proof = Some(proof);
        save(&e, &id, &r);
    }
    pub fn confirm_completion(
        e: Env,
        id: BytesN<32>,
        proof: BytesN<32>,
        recipient: Address,
        amount: i128,
        deadline: u64,
    ) {
        let mut r = payment(&e, &id, &recipient, amount, deadline);
        r.donor.require_auth();
        assert!(r.proof == Some(proof));
        r.state = symbol_short!("completed");
        save(&e, &id, &r);
        send(&e, &config(&e).charity, r.amount);
    }
    pub fn refund(e: Env, id: BytesN<32>) {
        let mut r = read(&e, &id);
        r.donor.require_auth();
        let now = e.ledger().timestamp();
        assert!(
            (r.state == symbol_short!("held") && now >= r.due && now < r.expires)
                || r.state == symbol_short!("return")
        );
        r.state = symbol_short!("refunded");
        save(&e, &id, &r);
        send(&e, &r.donor, r.amount);
    }
    pub fn report_death(e: Env, id: BytesN<32>, report: BytesN<32>) {
        config(&e).admin.require_auth();
        let mut r = read(&e, &id);
        assert!(r.state == symbol_short!("held"));
        r.report = Some(report);
        r.state = symbol_short!("review");
        save(&e, &id, &r);
    }
    pub fn verify_death(e: Env, id: BytesN<32>, report: BytesN<32>, consent: BytesN<32>) {
        config(&e).reviewer.require_auth();
        let mut r = read(&e, &id);
        assert!(
            r.state == symbol_short!("review") && r.report == Some(report) && r.consent == consent
        );
        r.appeal = e.ledger().timestamp() + 14 * DAY;
        r.state = symbol_short!("appeal");
        save(&e, &id, &r);
    }
    pub fn dispute(e: Env, id: BytesN<32>, actor: Address) {
        actor.require_auth();
        let mut r = read(&e, &id);
        let c = config(&e);
        assert!(r.state == symbol_short!("review") || r.state == symbol_short!("appeal"));
        assert!(
            actor == r.donor
                || actor == c.reviewer
                || actor == c.admin
                || r.plan.iter().any(|p| p.0 == actor)
        );
        r.state = symbol_short!("disputed");
        save(&e, &id, &r);
    }
    // A rejected death report can only restore a donor-signed refund.
    pub fn reject_report(e: Env, id: BytesN<32>) {
        config(&e).reviewer.require_auth();
        let mut r = read(&e, &id);
        assert!(r.state == symbol_short!("disputed"));
        r.state = symbol_short!("return");
        save(&e, &id, &r);
    }
    pub fn distribute(e: Env, id: BytesN<32>) {
        let mut r = read(&e, &id);
        let now = e.ledger().timestamp();
        if r.state == symbol_short!("held") {
            assert!(now >= r.expires);
            r.state = symbol_short!("gift");
        } else {
            assert!(r.state == symbol_short!("appeal") && now >= r.appeal);
            r.state = symbol_short!("inherited");
        }
        save(&e, &id, &r);
        for (to, value) in r.plan.iter() {
            send(&e, &to, value);
        }
    }
    pub fn get_status(e: Env, id: BytesN<32>) -> Option<Record> {
        e.storage().persistent().get(&id)
    }
}
#[cfg(test)]
mod test;
