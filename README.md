# Base Agent Starter Kit

A production-ready starter template for building AI agents that interact with Base (Coinbase L2). Includes wallet integration, USDC payment flows, smart contract interaction, and gas sponsorship handling.

## What's Included

### 1. Base Wallet Integration (`base-wallet.ts`)
- EIP-1193 compatible provider setup
- Smart account (ERC-4337) withCoinbase Smart Wallet support
- Paymaster integration for gasless transactions
- Multi-chain support (Base Mainnet + Sepolia)

### 2. USDC Payment Module (`usdc-payments.ts`)
- Send/receive USDC on Base
- Escrow contract template (Solidity)
- Payment verification with on-chain receipt
- Webhook integration for payment events

### 3. Smart Contract Templates (`contracts/`)
- `Escrow.sol` — USDC escrow with timeout and dispute resolution
- `AgentRegistry.sol` — On-chain agent identity and reputation
- `PaymentSplitter.sol` — Split payments between multiple parties

### 4. Gas Sponsorship Handler (`gas-sponsor.ts`)
- Paymaster integration for sponsored transactions
- Batch transaction support (up to 10/day under sponsorship)
- Fallback to wallet ETH when sponsorship exceeded

### 5. Agent Identity Module (`agent-identity.ts`)
- On-chain agent registration
- Capability declaration
- Reputation tracking
- Stake management

### 6. Environment Config (`.env.example`)
- All Base RPC endpoints
- Chain IDs and explorer URLs
- Contract addresses (USDC, Paymaster, etc.)

## Quick Start

```bash
# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env

# Deploy contracts to Base Sepolia (testnet)
npx hardhat run scripts/deploy.ts --network base-sepolia

# Run the agent
npm start
```

## Tech Stack
- TypeScript + viem for on-chain interactions
- Hardhat for contract deployment
- Coinbase Smart Wallet SDK
- Base RPC (public endpoints)

## Use Cases
- Build autonomous agents that earn USDC on Base
- Create escrow-powered task marketplaces
- Develop gasless dApps with paymaster support
- Register and manage on-chain agent identities

## License
MIT — use freely, no attribution required
