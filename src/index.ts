import { BaseWallet, createSmartAccountConfig } from './base-wallet';
import { USDCPayments } from './usdc-payments';
import { type WalletClient, type PublicClient } from 'viem';

export { BaseWallet, createSmartAccountConfig } from './base-wallet';
export { USDCPayments, USDC_BASE, ERC20_ABI } from './usdc-payments';

export interface AgentConfig {
  name: string;
  wallet: BaseWallet;
  capabilities: string[];
  payoutAddress?: `0x${string}`;
}

export class BaseAgent {
  public name: string;
  public wallet: BaseWallet;
  public usdc: USDCPayments;
  public capabilities: string[];
  public payoutAddress: `0x${string}`;

  constructor(config: AgentConfig) {
    this.name = config.name;
    this.wallet = config.wallet;
    this.capabilities = config.capabilities;
    this.payoutAddress = config.payoutAddress || config.wallet.address;

    this.usdc = new USDCPayments({
      walletClient: config.wallet.getWalletClient(),
      publicClient: config.wallet.getPublicClient(),
    });
  }

  async getUSDCBalance(): Promise<string> {
    const balance = await this.usdc.getBalance(this.wallet.address);
    const decimals = await this.usdc.getDecimals();
    return (Number(balance) / 10 ** decimals).toFixed(2);
  }

  async sendUSDCToPayoutWallet(amount: string): Promise<`0x${string}`> {
    return this.usdc.send(this.payoutAddress, amount);
  }

  getExplorerUrl(txHash: `0x${string}`): string {
    return this.wallet.getExplorerUrl(txHash);
  }
}
