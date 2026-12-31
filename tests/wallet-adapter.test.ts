import { afterEach, expect, it, vi } from 'vitest'
const kit = vi.hoisted(() => ({
  init: vi.fn(),
  authModal: vi.fn(),
  getAddress: vi.fn(),
  signTransaction: vi.fn(),
  disconnect: vi.fn(),
}))
vi.mock('@creit.tech/stellar-wallets-kit/sdk', () => ({ StellarWalletsKit: kit }))
vi.mock('@creit.tech/stellar-wallets-kit/modules/freighter', () => ({ FreighterModule: class {} }))
vi.mock('@creit.tech/stellar-wallets-kit/modules/wallet-connect', () => ({
  WalletConnectModule: class {},
  WalletConnectTargetChain: { TESTNET: 'testnet' },
}))
afterEach(() => {
  vi.resetModules()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

it.each([undefined, 'qa'])(
  'guards signing and initializes wallet modules once (project %s)',
  async (project) => {
    vi.stubEnv('NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID', project)
    vi.stubGlobal('location', { origin: 'http://localhost:3000' })
    const wallet = await import('../lib/wallet')
    await wallet.disconnect()
    expect(kit.disconnect).not.toHaveBeenCalled()
    await expect(wallet.sign('xdr', 'alice')).rejects.toThrow('cüzdanı')
    kit.authModal.mockResolvedValue({ address: 'alice' })
    expect(await wallet.connect()).toBe('alice')
    await wallet.connect()
    expect(kit.init).toHaveBeenCalledTimes(1)
    expect(kit.init.mock.calls[0][0].modules).toHaveLength(project ? 2 : 1)
    kit.getAddress.mockResolvedValueOnce({ address: 'bob' }).mockResolvedValueOnce({ address: 'alice' })
    await expect(wallet.sign('xdr', 'alice')).rejects.toThrow('cüzdanı')
    expect(kit.signTransaction).not.toHaveBeenCalled()
    kit.signTransaction.mockResolvedValue({ signedTxXdr: 'signed' })
    expect(await wallet.sign('xdr', 'alice')).toBe('signed')
    expect(kit.signTransaction).toHaveBeenCalledWith('xdr', {
      address: 'alice',
      networkPassphrase: 'Test SDF Network ; September 2015',
    })
    await wallet.disconnect()
    expect(kit.disconnect).toHaveBeenCalledOnce()
  },
)
