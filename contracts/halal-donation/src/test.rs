type Id = BytesN<32>;
use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    vec,
};
struct Case {
    env: Env,
    id: Id,
    donor: Address,
    son: Address,
    daughter: Address,
    c: Config,
    contract: Address,
}
impl Case {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        let addr = || Address::generate(&env);
        let asset = env.register_stellar_asset_contract_v2(addr()).address();
        let c = Config {
            asset,
            admin: addr(),
            reviewer: addr(),
            charity: addr(),
        };
        let contract = env.register(Escrow, (&c,));
        let id = Id::from_array(&env, &[7; 32]);
        let donor = addr();
        let son = addr();
        let daughter = addr();
        token::StellarAssetClient::new(&env, &c.asset).mint(&donor, &300);
        let client = EscrowClient::new(&env, &contract);
        client.create_donation(
            &id,
            &donor,
            &300,
            &vec![&env, (son.clone(), 200), (daughter.clone(), 100)],
            &id,
        );
        client.deposit(&id, &id, &300);
        Self {
            env,
            id,
            donor,
            son,
            daughter,
            c,
            contract,
        }
    }
    fn client(&self) -> EscrowClient<'_> {
        EscrowClient::new(&self.env, &self.contract)
    }
    fn balance(&self, a: &Address) -> i128 {
        token::Client::new(&self.env, &self.c.asset).balance(a)
    }
}
#[test]
fn completion() {
    let f = Case::new();
    let x = f.client();
    let due = x.get_status(&f.id).unwrap().due;
    assert!(x
        .try_confirm_completion(&f.id, &f.id, &f.c.charity, &300, &due)
        .is_err());
    x.evidence(&f.id, &f.id, &f.c.charity, &300, &due);
    x.confirm_completion(&f.id, &f.id, &f.c.charity, &300, &due);
    assert_eq!(f.balance(&f.c.charity), 300);
    assert!(x
        .try_confirm_completion(&f.id, &f.id, &f.c.charity, &300, &due)
        .is_err());
}
#[test]
fn refund_window() {
    let f = Case::new();
    let x = f.client();
    assert!(x.try_refund(&f.id).is_err());
    f.env.ledger().set_timestamp(30 * DAY);
    x.refund(&f.id);
    assert_eq!(f.balance(&f.donor), 300);
    assert!(x.try_refund(&f.id).is_err());
}
#[test]
fn gift() {
    let f = Case::new();
    let x = f.client();
    assert!(x.try_distribute(&f.id).is_err());
    f.env.ledger().set_timestamp(60 * DAY);
    assert!(x.try_refund(&f.id).is_err());
    x.distribute(&f.id);
    assert_eq!(f.balance(&f.son), 200);
    assert_eq!(f.balance(&f.daughter), 100);
    assert!(x.try_distribute(&f.id).is_err());
}
#[test]
fn death() {
    let f = Case::new();
    let x = f.client();
    x.report_death(&f.id, &f.id);
    f.env.ledger().set_timestamp(70 * DAY);
    assert!(x.try_distribute(&f.id).is_err());
    x.verify_death(&f.id, &f.id, &f.id);
    assert!(x.try_distribute(&f.id).is_err());
    f.env.ledger().set_timestamp(84 * DAY);
    x.distribute(&f.id);
    assert_eq!(f.balance(&f.daughter), 100);
}
#[test]
fn dispute() {
    let f = Case::new();
    let x = f.client();
    x.report_death(&f.id, &f.id);
    x.verify_death(&f.id, &f.id, &f.id);
    x.dispute(&f.id, &f.donor);
    f.env.ledger().set_timestamp(90 * DAY);
    assert!(x.try_distribute(&f.id).is_err());
    x.reject_report(&f.id);
    x.refund(&f.id);
    assert_eq!(f.balance(&f.donor), 300);
}
#[test]
fn missing_signature() {
    let f = Case::new();
    f.env.mock_auths(&[]);
    assert!(f.client().try_report_death(&f.id, &f.id).is_err());
}

#[test]
fn malformed_and_mutable_plans() {
    let f = Case::new();
    let x = f.client();
    let other = Id::from_array(&f.env, &[8; 32]);
    let duplicate = vec![&f.env, (f.son.clone(), 100), (f.son.clone(), 200)];
    assert!(x
        .try_create_donation(&other, &f.donor, &300, &duplicate, &other)
        .is_err());
    let plan = vec![&f.env, (f.son.clone(), 100)];
    assert!(x
        .try_create_donation(&other, &f.donor, &300, &plan, &other)
        .is_err());
    x.create_donation(&other, &f.donor, &100, &plan, &other);
    x.update_beneficiaries(&other, &vec![&f.env, (f.daughter.clone(), 100)], &f.id);
    assert_eq!(
        x.get_status(&other).unwrap().plan.first().unwrap().0,
        f.daughter
    );
    assert!(x.try_update_beneficiaries(&f.id, &plan, &other).is_err());
    assert!(x.try_deposit(&f.id, &f.id, &300).is_err());
}
#[test]
fn both_wallets_bind_all_fields_and_replacement_revokes_old_proof() {
    let f = Case::new();
    let x = f.client();
    let due = x.get_status(&f.id).unwrap().due;
    let to = &f.c.charity;
    x.evidence(&f.id, &f.id, to, &300, &due);
    assert_eq!(f.env.auths().get(0).unwrap().0, f.c.admin);
    let next = Id::from_array(&f.env, &[9; 32]);
    x.evidence(&f.id, &next, to, &300, &due);
    assert!(x
        .try_confirm_completion(&f.id, &f.id, to, &300, &due)
        .is_err());
    assert!(x
        .try_confirm_completion(&f.id, &next, &f.son, &300, &due)
        .is_err());
    assert!(x
        .try_confirm_completion(&f.id, &next, to, &301, &due)
        .is_err());
    assert!(x
        .try_confirm_completion(&f.id, &next, to, &300, &(due + 1))
        .is_err());
    assert_eq!(f.balance(to), 0);
    x.confirm_completion(&f.id, &next, to, &300, &due);
    assert_eq!(f.env.auths().get(0).unwrap().0, f.donor);
    assert_eq!(f.balance(to), 300);
}
#[test]
fn expired_or_unsigned_payment_cannot_release() {
    let f = Case::new();
    let x = f.client();
    let due = x.get_status(&f.id).unwrap().due;
    let to = &f.c.charity;
    f.env.mock_auths(&[]);
    assert!(x.try_evidence(&f.id, &f.id, to, &300, &due).is_err());
    f.env.mock_all_auths();
    x.evidence(&f.id, &f.id, to, &300, &due);
    f.env.mock_auths(&[]);
    assert!(x
        .try_confirm_completion(&f.id, &f.id, to, &300, &due)
        .is_err());
    f.env.mock_all_auths();
    f.env.ledger().set_timestamp(due);
    assert!(x
        .try_confirm_completion(&f.id, &f.id, to, &300, &due)
        .is_err());
    assert_eq!(f.balance(to), 0);
}

#[test]
fn release_before_deadline_closes_both_fallbacks() {
    let f = Case::new();
    let x = f.client();
    let due = x.get_status(&f.id).unwrap().due;
    f.env.ledger().set_timestamp(due - 1);
    x.evidence(&f.id, &f.id, &f.c.charity, &300, &due);
    assert_eq!(f.balance(&f.c.charity), 0);
    x.confirm_completion(&f.id, &f.id, &f.c.charity, &300, &due);
    f.env.ledger().set_timestamp(due);
    assert!(x.try_refund(&f.id).is_err());
    f.env.ledger().set_timestamp(due + 30 * DAY);
    assert!(x.try_distribute(&f.id).is_err());
    assert_eq!(f.balance(&f.c.charity), 300);
    assert_eq!(f.balance(&f.donor), 0);
    assert_eq!(f.balance(&f.son) + f.balance(&f.daughter), 0);
}

#[test]
fn admin_proof_alone_preserves_refund_until_last_second() {
    let f = Case::new();
    let x = f.client();
    let record = x.get_status(&f.id).unwrap();
    x.evidence(&f.id, &f.id, &f.c.charity, &300, &record.due);
    f.env.ledger().set_timestamp(record.expires - 1);
    assert!(x.try_distribute(&f.id).is_err());
    assert_eq!(f.balance(&f.donor), 0);
    x.refund(&f.id);
    f.env.ledger().set_timestamp(record.expires);
    assert!(x.try_distribute(&f.id).is_err());
    assert_eq!(f.balance(&f.donor), 300);
    assert_eq!(f.balance(&f.c.charity), 0);
}

#[test]
fn refund_requires_donor_even_when_due() {
    let f = Case::new();
    f.env.ledger().set_timestamp(30 * DAY);
    f.env.mock_auths(&[]);
    assert!(f.client().try_refund(&f.id).is_err());
    assert_eq!(f.balance(&f.contract), 300);
}

#[test]
fn family_transfer_once_at_exact_expiry() {
    let f = Case::new();
    let x = f.client();
    f.env.ledger().set_timestamp(60 * DAY - 1);
    assert!(x.try_distribute(&f.id).is_err());
    f.env.ledger().set_timestamp(60 * DAY);
    x.distribute(&f.id);
    assert!(x.try_distribute(&f.id).is_err());
    assert_eq!(f.balance(&f.son), 200);
    assert_eq!(f.balance(&f.daughter), 100);
    assert_eq!(f.balance(&f.contract), 0);
}

#[test]
fn appeal_stays_locked_until_fourteen_days_after_verification() {
    let f = Case::new();
    let x = f.client();
    x.report_death(&f.id, &f.id);
    f.env.ledger().set_timestamp(7 * DAY);
    f.env.mock_auths(&[]);
    assert!(x.try_verify_death(&f.id, &f.id, &f.id).is_err());
    f.env.mock_all_auths();
    x.verify_death(&f.id, &f.id, &f.id);
    f.env.ledger().set_timestamp(21 * DAY - 1);
    assert!(x.try_distribute(&f.id).is_err());
    f.env.ledger().set_timestamp(21 * DAY);
    x.distribute(&f.id);
    assert!(x.try_distribute(&f.id).is_err());
    assert_eq!(f.balance(&f.daughter), 100);
}
