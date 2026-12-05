// Nira Chain modification (2026-12-05): new file. Shapes of the nira-node REST API (`/nira/v1`,
// explorer/explorer.go), served by the Nira backend under `/api/v2/nira`.

export interface NiraChain {
  readonly name: string;
  readonly network: string;
  readonly chain_id: string;
  readonly evm_chain_id: number;
  readonly symbol: string;
  readonly height: number;
  readonly block_time: string;
  readonly epoch_length: number;
  readonly fin_interval: number;
  readonly committee_max_size: number;
  readonly committee_max_change: number;
  readonly validator_bond: string;
  readonly contracts: Readonly<Record<string, string>>;
}

export interface NiraConsensus {
  readonly height: number;
  readonly epoch: number;
  readonly epoch_start_height: number;
  readonly next_epoch_height: number;
  readonly blocks_recorded_in_epoch: number;
  readonly committee_size: number;
  readonly committee_max_size: number;
  readonly active_validators: number;
  readonly total_registered: number;
  readonly pending_activations: number;
  readonly pending_exits: number;
  readonly randomness: {
    readonly mix: string;
    readonly commits_for_next_epoch: number;
    readonly commits_this_epoch: number;
    readonly reveals_this_epoch: number;
  };
  readonly last_finalized_height: number;
  readonly last_finalized_hash: string;
  readonly finality_lag_blocks: number;
}

export interface NiraValidator {
  readonly id: number;
  readonly operator: string;
  readonly duty_address: string;
  readonly status: string;
  readonly seated: boolean;
  readonly tombstoned: boolean;
  readonly cons_pub_key: string;
  readonly cons_address: string;
  readonly bond: string;
  readonly activation_epoch: number;
  readonly active_since_height: number;
  readonly ready_for_epoch?: number;
  readonly signed_this_epoch: number;
  readonly accrued_rewards?: string;
}

export interface NiraValidators {
  readonly validators: Array<NiraValidator>;
  readonly total_registered: number;
  readonly next_from?: number;
}

export interface NiraCommittee {
  readonly epoch: number;
  readonly blocks_recorded_in_epoch: number;
  readonly members: Array<NiraValidator>;
}

export interface NiraCheckpoint {
  readonly height: number;
  readonly hash: string;
  readonly eligible: number;
  readonly attestations: number;
  readonly quorum_needed: number;
  readonly 'final': boolean;
  readonly attester_budget: string;
  readonly window_end_height: number;
}

export interface NiraSupply {
  readonly total: string;
  readonly reserve: string;
  readonly bonded: string;
  readonly circulating: string;
}

export interface NiraRewards {
  readonly free_reserve: string;
  readonly reserve_balance: string;
  readonly unclaimed_accrued: string;
  readonly attester_budget_per_checkpoint: string;
}
