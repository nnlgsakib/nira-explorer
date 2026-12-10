// Nira Chain modification (2026-12-05): new file. Staking and reserve contracts, the operator's
// wallet and transactions, for the My validator and Register pages. Transactions are simulated
// first, so a revert shows its reason before the wallet opens.
import { Flex, Text } from '@chakra-ui/react';
import React from 'react';
import type { Abi, Hash } from 'viem';
import { BaseError, ContractFunctionRevertedError, parseEther } from 'viem';
import { useAccount, useConnect, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi';
import { injected } from 'wagmi/connectors';

import config from 'configs/app';
import getErrorMessage from 'lib/errors/getErrorMessage';
import useWallet from 'lib/web3/useWallet';
import { Button } from 'toolkit/chakra/button';
import { toaster } from 'toolkit/chakra/toaster';

export const STAKING = '0x0000000000000000000000000000000000001000';
export const RESERVE = '0x0000000000000000000000000000000000001004';
export const BOND = parseEther('100000');
export const ZERO = BigInt(0);

// ponytail: same order as Status in contracts/src/System.sol
export const STATUS = [ 'none', 'pending', 'active', 'jailed', 'exiting', 'unbonding', 'withdrawn', 'tombstoned' ] as const;

const err = (name: string) => ({ type: 'error', name, inputs: [] }) as const;

export const STAKING_ABI = [
  { type: 'function', name: 'register', stateMutability: 'payable', outputs: [], inputs: [
    { name: 'consPubKey', type: 'bytes32' }, { name: 'pop', type: 'bytes' }, { name: 'duty', type: 'address' }, { name: 'dutyPop', type: 'bytes' } ] },
  { type: 'function', name: 'setDuty', stateMutability: 'nonpayable', outputs: [], inputs: [
    { name: 'duty', type: 'address' }, { name: 'dutyPop', type: 'bytes' } ] },
  { type: 'function', name: 'requestExit', stateMutability: 'nonpayable', outputs: [], inputs: [] },
  { type: 'function', name: 'withdraw', stateMutability: 'nonpayable', outputs: [], inputs: [] },
  { type: 'function', name: 'unjail', stateMutability: 'payable', outputs: [], inputs: [] },
  { type: 'function', name: 'getValidator', stateMutability: 'view', inputs: [ { name: 'id', type: 'uint64' } ], outputs: [ {
    name: '', type: 'tuple', components: [
      { name: 'operator', type: 'address' }, { name: 'status', type: 'uint8' }, { name: 'seated', type: 'bool' },
      { name: 'tombstoned', type: 'bool' }, { name: 'activationEpoch', type: 'uint32' }, { name: 'consPubKey', type: 'bytes32' },
      { name: 'bond', type: 'uint96' }, { name: 'activeSince', type: 'uint64' }, { name: 'jailedUntilEpoch', type: 'uint32' },
      { name: 'rotationEpochPlus1', type: 'uint32' }, { name: 'readyEpoch', type: 'uint32' }, { name: 'unbondEndHeight', type: 'uint64' },
      { name: 'signEpoch', type: 'uint32' }, { name: 'signCount', type: 'uint32' }, { name: 'lastSigned', type: 'uint64' },
      { name: 'duty', type: 'address' },
    ] } ] },
  err('ErrWrongBond'), err('ErrOperatorExists'), err('ErrBadKey'), err('ErrKeyUsed'), err('ErrBadPoP'), err('ErrNotValidator'),
  err('ErrBadDuty'), err('ErrCannotExit'), err('ErrNotUnbonding'), err('ErrStillUnbonding'), err('ErrNotJailed'),
  err('ErrStillJailed'), err('ErrWrongTopUp'), err('ErrTransfer'),
] as const satisfies Abi;

export const RESERVE_ABI = [
  { type: 'function', name: 'claim', stateMutability: 'nonpayable', outputs: [], inputs: [ { name: 'id', type: 'uint64' } ] },
  err('ErrNotAuthorized'), err('ErrNothingToClaim'), err('ErrTransfer'),
] as const satisfies Abi;

const REASONS: Record<string, string> = {
  ErrWrongBond: 'The bond must be exactly 100,000 NIRA.',
  ErrOperatorExists: 'This wallet already operates a validator or is a duty address.',
  ErrBadKey: 'The consensus key is empty.',
  ErrKeyUsed: 'This consensus key is already registered.',
  ErrBadPoP: 'The registration was built for another operator or chain. Build it again with --operator set to this wallet.',
  ErrNotValidator: 'This validator has left or was tombstoned.',
  ErrBadDuty: 'The duty proof does not match: run nirad duty pop with this operator address on the node that holds the key. Or the duty address is already used, empty, or the operator address.',
  ErrCannotExit: 'Only a pending, active or jailed validator can leave.',
  ErrNotUnbonding: 'The bond is not unbonding.',
  ErrStillUnbonding: 'The bond is still unbonding.',
  ErrNotJailed: 'The validator is not jailed.',
  ErrStillJailed: 'The jail period has not ended yet.',
  ErrWrongTopUp: 'The top-up must bring the bond back to exactly 100,000 NIRA.',
  ErrTransfer: 'The payment to the operator address failed.',
  ErrNotAuthorized: 'Only the operator address can do this.',
  ErrNothingToClaim: 'There are no rewards to claim.',
};

export function errorText(e: unknown): string {
  if (e instanceof BaseError) {
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    const name = revert instanceof ContractFunctionRevertedError ? revert.data?.errorName : undefined;
    return (name && REASONS[name]) || e.shortMessage;
  }
  return getErrorMessage(e) ?? 'The transaction failed.';
}

interface Call {
  readonly address: `0x${ string }`;
  readonly abi: Abi;
  readonly functionName: string;
  readonly args?: ReadonlyArray<unknown>;
  readonly value?: bigint;
}

/** Sends one contract call from the connected wallet: switch chain, simulate, sign, wait. */
export function useOperatorTx(onDone: () => void) {
  const { address } = useAccount();
  const client = usePublicClient({ chainId: Number(config.chain.id) });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const [ pending, setPending ] = React.useState<string>();

  const send = React.useCallback(async(label: string, call: Call) => {
    if (!client || !address) {
      return;
    }
    setPending(label);
    try {
      await switchChainAsync({ chainId: Number(config.chain.id) });
      const { request } = await client.simulateContract({ ...call, account: address } as Parameters<typeof client.simulateContract>[0]);
      const hash: Hash = await writeContractAsync(request as Parameters<typeof writeContractAsync>[0]);
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== 'success') {
        throw new Error('The transaction was reverted.');
      }
      toaster.success({ title: `${ label }: done`, description: `Transaction ${ hash.slice(0, 10) }… is in block ${ receipt.blockNumber }.` });
      onDone();
    } catch (e) {
      toaster.error({ title: `${ label }: failed`, description: errorText(e) });
    } finally {
      setPending(undefined);
    }
  }, [ address, client, switchChainAsync, writeContractAsync, onDone ]);

  return { send, pending };
}

const blockchainInteraction = config.features.blockchainInteraction;

/** Connect buttons: the explorer's wallet modal when it is set up, otherwise the browser wallets found on the page. */
export const ConnectWallet = () => {
  const wallet = useWallet({ source: 'Profile' });
  const { connectors, connectAsync, isPending } = useConnect();

  const connectWith = React.useCallback((id?: string) => async() => {
    try {
      await connectAsync({ connector: connectors.find((c) => c.id === id) ?? injected() });
    } catch (e) {
      toaster.error({ title: 'Wallet not connected', description: errorText(e) });
    }
  }, [ connectors, connectAsync ]);

  if (blockchainInteraction.isEnabled) {
    return <Button onClick={ wallet.connect } loading={ wallet.isOpen }>Connect wallet</Button>;
  }
  if (connectors.length === 0) {
    return (
      <Flex direction="column" gap={ 2 } alignItems="flex-start">
        <Button onClick={ connectWith() } loading={ isPending }>Connect wallet</Button>
        <Text textStyle="sm" color="text.secondary">Needs a browser wallet such as MetaMask or Rabby.</Text>
      </Flex>
    );
  }
  return (
    <Flex gap={ 3 } flexWrap="wrap">
      { connectors.map((c) => (
        <Button key={ c.uid } onClick={ connectWith(c.id) } loading={ isPending } variant={ c === connectors[0] ? 'solid' : 'outline' }>
          Connect { c.name }
        </Button>
      )) }
    </Flex>
  );
};
