// Nira Chain modification (2026-12-05): new file. Placeholders shown while data loads.
import type { NiraValidator } from 'types/api/nira';

import { ADDRESS_HASH } from 'stubs/addressParams';

export const NIRA_VALIDATOR: NiraValidator = {
  id: 1, operator: ADDRESS_HASH, duty_address: ADDRESS_HASH, status: 'active', seated: true, tombstoned: false,
  cons_pub_key: '0x', cons_address: ADDRESS_HASH, bond: '100000000000000000000000', activation_epoch: 1,
  active_since_height: 1, signed_this_epoch: 0, accrued_rewards: '0',
};

export const NIRA_VALIDATORS = Array.from({ length: 7 }, (_, i) => ({ ...NIRA_VALIDATOR, id: i + 1 }));
