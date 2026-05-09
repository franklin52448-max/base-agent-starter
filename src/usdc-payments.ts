import { type WalletClient, type PublicClient, encodeFunctionData, parseUnits } from 'viem';
import { base } from 'viem/chains';

// Base USDC contract address (Circle native USDC)
export const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as const;

// ERC-20 ABI (minimal: transfer, balanceOf, approve, allowance)
export const ERC20_ABI = [
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'allowance',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'decimals',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
] as const;

export interface USDCPaymentConfig {
  walletClient: WalletClient;
  publicClient: PublicClient;
  usdcAddress?: `0x${string}`;
}

export class USDCPayments {
  private walletClient: WalletClient;
  private publicClient: PublicClient;
  private usdcAddress: `0x${string}`;

  constructor(config: USDCPaymentConfig) {
    this.walletClient = config.walletClient;
    this.publicClient = config.publicClient;
    this.usdcAddress = config.usdcAddress || USDC_BASE;
  }

  /**
   * Get USDC balance for an address
   */
  async getBalance(address: `0x${string}`): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.usdcAddress,
      abi: ERC20_ABI,
      functionName: 'balanceOf',
      args: [address],
    }) as Promise<bigint>;
  }

  /**
   * Get USDC decimals (should be 6)
   */
  async getDecimals(): Promise<number> {
    const decimals = await this.publicClient.readContract({
      address: this.usdcAddress,
      abi: ERC20_ABI,
      functionName: 'decimals',
    });
    return Number(decimals);
  }

  /**
   * Send USDC to a recipient
   */
  async send(to: `0x${string}`, amount: string): Promise<`0x${string}`> {
    const decimals = await this.getDecimals();
    const amountWei = parseUnits(amount, decimals);

    const hash = await this.walletClient.writeContract({
      address: this.usdcAddress,
      abi: ERC20_ABI,
      functionName: 'transfer',
      args: [to, amountWei],
      account: this.walletClient.account,
      chain: this.walletClient.chain,
    });

    return hash;
  }

  /**
   * Approve a spender to transfer USDC on your behalf
   */
  async approve(spender: `0x${string}`, amount: string): Promise<`0x${string}`> {
    const decimals = await this.getDecimals();
    const amountWei = parseUnits(amount, decimals);

    const hash = await this.walletClient.writeContract({
      address: this.usdcAddress,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [spender, amountWei],
      account: this.walletClient.account,
      chain: this.walletClient.chain,
    });

    return hash;
  }

  /**
   * Check allowance a spender has
   */
  async allowance(owner: `0x${string}`, spender: `0x${string}`): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.usdcAddress,
      abi: ERC20_ABI,
      functionName: 'allowance',
      args: [owner, spender],
    }) as Promise<bigint>;
  }

  /**
   * Verify a payment was received (check tx receipt)
   */
  async verifyPayment(txHash: `0x${string}`): Promise<{
    confirmed: boolean;
    from: `0x${string}`;
    to: `0x${string}`;
    value: bigint;
    blockNumber: bigint;
  }> {
    const receipt = await this.publicClient.getTransactionReceipt({ hash: txHash });
    if (!receipt) return { confirmed: false, from: '0x0', to: '0x0', value: BigInt(0), blockNumber: BigInt(0) };

    const tx = await this.publicClient.getTransaction({ hash: txHash });
    return {
      confirmed: receipt.status === 'success',
      from: tx.from,
      to: tx.to || '0x0',
      value: tx.value,
      blockNumber: receipt.blockNumber,
    };
  }
}
