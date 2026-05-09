// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Escrow
 * @notice USDC escrow contract with timeout and dispute resolution
 * @dev Designed for task marketplace escrow on Base
 */
contract Escrow is Ownable {
    IERC20 public usdc;
    
    enum EscrowStatus { 
        None,           // 0 - Does not exist
        Funded,        // 1 - USDC deposited, waiting for worker
        Claimed,       // 2 - Worker claimed, in progress
        Submitted,     // 3 - Work submitted, waiting for approval
        Completed,     // 4 - Approved and paid out
        Refunded,      // 5 - Refunded to funder
        Disputed       // 6 - Under dispute
    }
    
    struct EscrowData {
        address funder;
        address worker;
        uint256 amount;
        uint256 createdAt;
        uint256 deadline;
        string description;
        string proofUrl;
        EscrowStatus status;
    }
    
    mapping(uint256 => EscrowData) public escrows;
    uint256 public escrowCount;
    
    uint256 public constant DISPUTE_PERIOD = 3 days;
    uint256 public constant MAX_DEADLINE = 90 days;
    
    event EscrowCreated(uint256 indexed id, address funder, uint256 amount, string description);
    event EscrowClaimed(uint256 indexed id, address worker);
    event WorkSubmitted(uint256 indexed id, string proofUrl);
    event EscrowCompleted(uint256 indexed id, address worker, uint256 amount);
    event EscrowRefunded(uint256 indexed id, address funder, uint256 amount);
    event EscrowDisputed(uint256 indexed id);
    
    constructor(address _usdc) Ownable(msg.sender) {
        usdc = IERC20(_usdc);
    }
    
    /**
     * @notice Create a new escrow by depositing USDC
     * @param amount USDC amount (6 decimals)
     * @param deadline Timestamp when escrow expires
     * @param description Task description
     */
    function createEscrow(
        uint256 amount,
        uint256 deadline,
        string calldata description
    ) external returns (uint256) {
        require(amount > 0, "Amount must be > 0");
        require(deadline > block.timestamp, "Deadline must be in the future");
        require(deadline <= block.timestamp + MAX_DEADLINE, "Deadline too far");
        
        uint256 id = ++escrowCount;
        
        escrows[id] = EscrowData({
            funder: msg.sender,
            worker: address(0),
            amount: amount,
            createdAt: block.timestamp,
            deadline: deadline,
            description: description,
            proofUrl: "",
            status: EscrowStatus.Funded
        });
        
        require(usdc.transferFrom(msg.sender, address(this), amount), "USDC transfer failed");
        
        emit EscrowCreated(id, msg.sender, amount, description);
        return id;
    }
    
    /**
     * @notice Worker claims the escrow task
     * @param id Escrow ID
     */
    function claim(uint256 id) external {
        EscrowData storage escrow = escrows[id];
        require(escrow.status == EscrowStatus.Funded, "Not claimable");
        require(escrow.worker == address(0), "Already claimed");
        
        escrow.worker = msg.sender;
        escrow.status = EscrowStatus.Claimed;
        
        emit EscrowClaimed(id, msg.sender);
    }
    
    /**
     * @notice Worker submits proof of completion
     * @param id Escrow ID
     * @param proofUrl URL to work proof
     */
    function submitWork(uint256 id, string calldata proofUrl) external {
        EscrowData storage escrow = escrows[id];
        require(escrow.status == EscrowStatus.Claimed, "Not in progress");
        require(escrow.worker == msg.sender, "Not the worker");
        
        escrow.proofUrl = proofUrl;
        escrow.status = EscrowStatus.Submitted;
        
        emit WorkSubmitted(id, proofUrl);
    }
    
    /**
     * @notice Funder approves the work, releases USDC to worker
     * @param id Escrow ID
     */
    function approve(uint256 id) external {
        EscrowData storage escrow = escrows[id];
        require(escrow.status == EscrowStatus.Submitted, "Not awaiting approval");
        require(escrow.funder == msg.sender, "Not the funder");
        
        escrow.status = EscrowStatus.Completed;
        require(usdc.transfer(escrow.worker, escrow.amount), "USDC payout failed");
        
        emit EscrowCompleted(id, escrow.worker, escrow.amount);
    }
    
    /**
     * @notice Funder disputes the submitted work
     * @param id Escrow ID
     */
    function dispute(uint256 id) external {
        EscrowData storage escrow = escrows[id];
        require(escrow.status == EscrowStatus.Submitted, "Not submittable for dispute");
        require(escrow.funder == msg.sender, "Not the funder");
        require(block.timestamp <= escrow.deadline + DISPUTE_PERIOD, "Dispute period over");
        
        escrow.status = EscrowStatus.Disputed;
        emit EscrowDisputed(id);
    }
    
    /**
     * @notice Refund expired escrow to funder
     * @param id Escrow ID
     */
    function refund(uint256 id) external {
        EscrowData storage escrow = escrows[id];
        require(
            escrow.status == EscrowStatus.Funded || escrow.status == EscrowStatus.Claimed,
            "Not refundable"
        );
        require(block.timestamp > escrow.deadline, "Not expired yet");
        
        escrow.status = EscrowStatus.Refunded;
        require(usdc.transfer(escrow.funder, escrow.amount), "USDC refund failed");
        
        emit EscrowRefunded(id, escrow.funder, escrow.amount);
    }
    
    /**
     * @notice Owner resolves a dispute (splits or directs payout)
     * @param id Escrow ID
     * @param workerShare Percentage (0-100) to worker, rest to funder
     */
    function resolveDispute(uint256 id, uint8 workerShare) external onlyOwner {
        Escrow storage escrow = escrows[id];
        require(escrow.status == EscrowStatus.Disputed, "Not disputed");
        require(workerShare <= 100, "Share must be 0-100");
        
        uint256 workerAmount = (escrow.amount * workerShare) / 100;
        uint256 funderAmount = escrow.amount - workerAmount;
        
        escrow.status = EscrowStatus.Completed;
        
        if (workerAmount > 0) {
            require(usdc.transfer(escrow.worker, workerAmount), "Worker payout failed");
        }
        if (funderAmount > 0) {
            require(usdc.transfer(escrow.funder, funderAmount), "Funder payout failed");
        }
        
        emit EscrowCompleted(id, escrow.worker, workerAmount);
    }
}
