import { createWalletClient, createPublicClient, http, type WalletClient, type PublicClient } from 'viem';
import { base, baseSepolia } from 'viem/chains';

export interface BaseWalletConfig {
  privateKey?: `0x${string}`;
  rpcUrl?: string;
  chain?: 'base' | 'base-sepolia';
  paymasterUrl?: string;
}

export interface SmartAccountConfig {
  owner: `0x${string}`;
  salt?: bigint;
  paymaster?: {
    url: string;
    sponsorshipLimit: number; // max gas per tx
  };
}

export class BaseWallet {
  private walletClient: WalletClient;
  private publicClient: PublicClient;
  private chain: typeof base | typeof baseSepolia;

  constructor(config: BaseWalletConfig) {
    this.chain = config.chain === 'base-sepolia' ? baseSepolia : base;
    const rpcUrl = config.rpcUrl || this.chain.rpcUrls.default.http[0];

    this.publicClient = createPublicClient({
      chain: this.chain,
      transport: http(rpcUrl),
    });

    if (config.privateKey) {
      this.walletClient = createWalletClient({
        account: config.privateKey,
        chain: this.chain,
        transport: http(rpcUrl),
      });
    }
  }

  get address(): `0x${string}` {
    return this.walletClient.account.address;
  }

  get chainId(): number {
    return this.chain.id;
  }

  getPublicClient(): PublicClient {
    return this.publicClient;
  }

  getWalletClient(): WalletClient {
    return this.walletClient;
  }

  async getBalance(address?: `0x${string}`): Promise<bigint> {
    return this.publicClient.getBalance({
      address: address || this.address,
    });
  }

  async sendETH(to: `0x${string}`, amount: bigint): Promise<`0x${string}`> {
    const hash = await this.walletClient.sendTransaction({
      to,
      value: amount,
      account: this.walletClient.account,
      chain: this.chain,
    });
    return hash;
  }

  getExplorerUrl(txHash: `0x${string}`): string {
    return `${this.chain.blockExplorers.default.url}/tx/${txHash}`;
  }
}

// Smart Account (ERC-4337) helper
export function createSmartAccountConfig(
  ownerAddress: `0x${string}`,
  paymasterUrl?: string
): SmartAccountConfig {
  return {
    owner: ownerAddress,
    salt: BigInt(0),
    ...(paymasterUrl ? {
      paymaster: {
        url: paymasterUrl,
        sponsorshipLimit: 100000, // gas limit per sponsored tx
      },
    } : {}),
  };
}
