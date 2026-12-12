// Nira Chain modification (2026-12-05): new file. My validator: the connected operator wallet's
// validator, its lifecycle, rewards (claim), node duties and the operator actions.
// we use custom heading sizes here, as ui/home/HeroBanner does
// eslint-disable-next-line no-restricted-imports
import { Box, Flex, Grid, Heading, Text } from '@chakra-ui/react';
import React from 'react';
import { formatUnits, isAddress } from 'viem';
import { useAccount, useBalance, useDisconnect, useReadContract } from 'wagmi';

import type { NiraValidator } from 'types/api/nira';

import { route } from 'nextjs-routes';

import config from 'configs/app';
import useApiQuery from 'lib/api/useApiQuery';
import getErrorObjStatusCode from 'lib/errors/getErrorObjStatusCode';
import { Button } from 'toolkit/chakra/button';
import { Input } from 'toolkit/chakra/input';
import { Link } from 'toolkit/chakra/link';
import { Skeleton } from 'toolkit/chakra/skeleton';
import { BOND, ZERO, ConnectWallet, RESERVE, RESERVE_ABI, STAKING, STAKING_ABI, STATUS, useOperatorTx } from 'ui/nira/operator';
import AddressEntity from 'ui/shared/entities/address/AddressEntity';
import BlockEntity from 'ui/shared/entities/block/BlockEntity';
import PageTitle from 'ui/shared/Page/PageTitle';

const REFRESH_MS = 5_000;
const MINT = '#1BEC8A';
const WARN = '#F5A524';
const DANGER = '#F2545B';
const IDLE = { _light: '#D5DCE2', _dark: '#242E3B' };
const STEPS = [ 'Registered', 'Active', 'Exiting', 'Unbonding', 'Withdrawn' ] as const;
const STEP_OF: Record<string, number> = { pending: 0, active: 1, jailed: 1, exiting: 2, unbonding: 3, tombstoned: 3, withdrawn: 4 };

const nira = (wei: bigint | string | undefined): string =>
  wei === undefined ? '–' : Number(formatUnits(BigInt(wei), 18)).toLocaleString(undefined, { maximumFractionDigits: 2 });

const Panel = ({ title, children }: { readonly title: string; readonly children: React.ReactNode }) => (
  <Box borderWidth="1px" borderColor="border.divider" borderRadius="lg" bg={{ _light: 'white', _dark: 'gray.900' }} p={{ base: 4, lg: 5 }}>
    <Text fontWeight={ 600 } mb={ 3 }>{ title }</Text>
    { children }
  </Box>
);

const Row = ({ label, children }: { readonly label: string; readonly children: React.ReactNode }) => (
  <Flex justifyContent="space-between" gap={ 4 } py={ 2 } borderTopWidth="1px" borderColor="border.divider" _first={{ borderTopWidth: 0 }}>
    <Text color="text.secondary" flexShrink={ 0 }>{ label }</Text>
    <Box minW={ 0 } textAlign="right">{ children }</Box>
  </Flex>
);

const INFO = '#7AA2F7';
const TONE: Record<string, string> = { pending: INFO, active: MINT, jailed: WARN, exiting: INFO, unbonding: INFO, tombstoned: DANGER };
const short = (n: number): string => n >= 10_000 ? `${ (n / 1000).toFixed(n >= 100_000 ? 0 : 1) }k` : n.toLocaleString();

/** The validator's path. Jail and tombstone are detours hanging off the stage they happened in, not stages of their own. */
const Journey = ({ status, tombstoned, detour }: { readonly status: string; readonly tombstoned: boolean; readonly detour?: string }) => {
  const at = STEP_OF[status] ?? 0;
  const off = status === 'jailed' || tombstoned;
  const tone = tombstoned ? DANGER : WARN;
  return (
    <Flex as="ol" aria-label="Validator lifecycle" listStyleType="none" mt={ 6 } gap={ 1 } overflowX="auto" pb={ off ? 10 : 0 }>
      { STEPS.map((step, i) => {
        const current = i === at;
        const done = i < at || (current && !off);
        return (
          <Box as="li" key={ step } flex={ 1 } minW="88px" position="relative" aria-current={ current ? 'step' : undefined }>
            <Box h="6px" borderRadius="full" bg={ done ? MINT : IDLE } opacity={ done && !current ? 0.55 : 1 }
              boxShadow={ current && !off ? `0 0 12px ${ MINT }` : undefined }/>
            <Text mt={ 2 } textStyle="xs" letterSpacing="0.06em" textTransform="uppercase"
              fontWeight={ current ? 700 : 500 } color={ current ? 'text.primary' : 'text.secondary' }>
              { step }
            </Text>
            { current && off && (
              <Flex position="absolute" top="34px" left={ 0 } alignItems="center" gap={ 2 } whiteSpace="nowrap">
                <Box w="10px" h="18px" borderLeftWidth="2px" borderBottomWidth="2px" borderColor={ tone } borderBottomLeftRadius="8px" mt="-12px"/>
                <Text textStyle="xs" fontWeight={ 600 } px={ 2 } py="2px" borderRadius="full" color={ tone } borderWidth="1px" borderColor={ tone }>
                  { detour }
                </Text>
              </Flex>
            ) }
          </Box>
        );
      }) }
    </Flex>
  );
};

const Chip = ({ label, value }: { readonly label: string; readonly value: React.ReactNode }) => (
  <Box px={ 3 } py={ 2 } borderRadius="md" bg={{ _light: 'blackAlpha.50', _dark: 'whiteAlpha.50' }}>
    <Text textStyle="xs" color="text.secondary" textTransform="uppercase" letterSpacing="0.06em">{ label }</Text>
    <Text fontWeight={ 600 } fontVariantNumeric="tabular-nums">{ value }</Text>
  </Box>
);

/** Header: a glowing orb with the one number that matters now, the state in big type, the facts, then the path. */
const StatusHero = ({ v, status, tombstoned, now, loading, epoch, height, jailedUntil, unbondEnd, epochLen, bond }: {
  readonly v: NiraValidator | undefined; readonly status: string; readonly tombstoned: boolean; readonly now: string; readonly loading: boolean;
  readonly epoch: number; readonly height: number; readonly jailedUntil: number; readonly unbondEnd: number; readonly epochLen: number;
  readonly bond: bigint | string | undefined;
}) => {
  const tone = tombstoned ? DANGER : TONE[status] ?? 'gray';
  const sym = config.chain.currency.symbol;
  let big = `#${ v?.id ?? '–' }`;
  let small = 'validator';
  const facts: Array<[ string, React.ReactNode ]> = [ [ 'Bond', `${ nira(bond) } ${ sym }` ], [ 'Seat', v?.seated ? 'In the committee' : 'Not seated' ] ];
  if (status === 'jailed') {
    big = String(Math.max(jailedUntil - epoch, 0));
    small = jailedUntil > epoch ? 'epochs left' : 'free now';
    facts.push([ 'Free at', `block ${ (jailedUntil * epochLen).toLocaleString() }` ]);
  } else if (status === 'unbonding') {
    big = short(Math.max(unbondEnd - height, 0));
    small = 'blocks to unlock';
    facts.push([ 'Unlocks at', `block ${ unbondEnd.toLocaleString() }` ]);
  } else if (status === 'pending' && v) {
    big = String(Math.max(v.activation_epoch - epoch, 0));
    small = 'epochs to start';
  } else if (status === 'active' && v) {
    big = short(v.signed_this_epoch);
    small = 'signed this epoch';
  }
  facts.push([ 'Rewards', `${ nira(v?.accrued_rewards ?? '0') } ${ sym }` ]);
  const label = tombstoned ? 'Tombstoned' : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <Box position="relative" overflow="hidden" borderRadius="xl" borderWidth="1px" borderColor="border.divider" mb={ 8 }
      p={{ base: 5, lg: 7 }} bg={{ _light: 'white', _dark: 'gray.900' }}>
      <Box position="absolute" inset={ 0 } pointerEvents="none" opacity={ 0.14 }
        bgImage={ `radial-gradient(600px circle at 0% 0%, ${ tone }, transparent 60%)` }/>
      <Skeleton loading={ loading }>
        <Flex position="relative" gap={{ base: 5, lg: 8 }} alignItems="center" direction={{ base: 'column', md: 'row' }}>
          <Flex flexShrink={ 0 } w="132px" h="132px" borderRadius="full" direction="column" alignItems="center" justifyContent="center"
            position="relative" borderWidth="3px" borderColor={ tone } boxShadow={ `0 0 0 8px ${ tone }22` }
            _before={{ content: '""', position: 'absolute', inset: '-3px', borderRadius: 'full', boxShadow: `0 0 44px ${ tone }`,
              animation: status === 'active' || status === 'jailed' ? 'pulse 2.4s ease-in-out infinite' : undefined, _motionReduce: { animation: 'none' } }}>
            <Text fontFamily="heading" fontWeight={ 800 } fontSize="40px" lineHeight="44px" fontVariantNumeric="tabular-nums">{ big }</Text>
            <Text textStyle="xs" color="text.secondary" textAlign="center" px={ 3 }>{ small }</Text>
          </Flex>
          <Box flex={ 1 } minW={ 0 }>
            <Flex alignItems="center" gap={ 3 } mb={ 1 } flexWrap="wrap">
              <Text textStyle="sm" color="text.secondary" letterSpacing="0.08em" textTransform="uppercase">Validator #{ v?.id ?? '–' }</Text>
              { v && <Link href={ route({ pathname: '/validators/[id]', query: { id: String(v.id) } }) } textStyle="sm">Public page</Link> }
            </Flex>
            <Heading as="h2" fontFamily="heading" fontWeight={ 800 } fontSize={{ base: '36px', lg: '48px' }} lineHeight="1.1" color={ tone }>{ label }</Heading>
            <Text mt={ 2 } maxW="64ch" color="text.secondary">{ now || 'Loading…' }</Text>
            <Grid mt={ 4 } gap={ 2 } templateColumns={{ base: '1fr 1fr', lg: `repeat(${ facts.length }, minmax(0, max-content))` }}>
              { facts.map(([ l, val ]) => <Chip key={ l } label={ l } value={ val }/>) }
            </Grid>
          </Box>
        </Flex>
        <Journey status={ status } tombstoned={ tombstoned }
          detour={ tombstoned ? 'Tombstoned: double-sign' : `Jailed · until epoch ${ jailedUntil }` }/>
      </Skeleton>
    </Box>
  );
};

/** Jailed: back to validating (top up a slashed bond, or just unjail) or leave. Shown first, as it is the one thing to do. */
const Comeback = ({ bond, topUp, balance, accrued, epoch, jailedUntil, epochLen, height, pending, confirmExit, onUnjail, onExit, onKeep }: {
  readonly bond: bigint; readonly topUp: bigint; readonly balance: bigint | undefined; readonly accrued: bigint;
  readonly epoch: number; readonly jailedUntil: number; readonly epochLen: number; readonly height: number;
  readonly pending: string | undefined; readonly confirmExit: boolean;
  readonly onUnjail: () => void; readonly onExit: () => void; readonly onKeep: () => void;
}) => {
  const sym = config.chain.currency.symbol;
  const open = epoch >= jailedUntil;
  const openAt = jailedUntil * epochLen;
  const short = balance !== undefined && balance < topUp;
  return (
    <Box borderWidth="1px" borderColor={ WARN } borderRadius="lg" p={{ base: 4, lg: 5 }} mb={ 8 } role="region" aria-label="Action needed">
      <Text fontWeight={ 600 } mb={ 2 }>Action needed: validate again or leave</Text>
      { topUp > ZERO ? (
        <Text mb={ 3 }>
          Your bond is { nira(bond) } of 100,000 { sym }: a slash took { nira(topUp) } { sym }. To validate again, top it up
          with { nira(topUp) } { sym }. Or leave, and the { nira(bond) } { sym } comes back to this wallet after unbonding.
        </Text>
      ) : (
        <Text mb={ 3 }>Your bond is complete. Once the jail is over the node unjails itself when it is online, or you unjail it here.</Text>
      ) }
      { !open && (
        <Text color="text.secondary" mb={ 3 }>
          Possible from epoch { jailedUntil }, block { openAt.toLocaleString() }: { Math.max(openAt - height, 0).toLocaleString() } blocks from now.
          Start the node before then, so it is synced when it signs again.
        </Text>
      ) }
      { short && (
        <Text color={ DANGER } mb={ 3 }>
          This wallet has { nira(balance) } { sym }: { nira(topUp - balance) } { sym } more is needed, plus a little for gas.
          { accrued > ZERO && ` Claiming your ${ nira(accrued) } ${ sym } of rewards helps.` }
        </Text>
      ) }
      <Flex gap={ 3 } alignItems="center" flexWrap="wrap">
        <Button onClick={ onUnjail } loading={ pending === 'Unjail' } disabled={ !open || short || Boolean(pending) }>
          { topUp > ZERO ? `Top up ${ nira(topUp) } ${ sym } and validate again` : 'Unjail and validate again' }
        </Button>
        <Button onClick={ onExit } variant="outline" loading={ pending === 'Leave the validator set' } disabled={ Boolean(pending) }>
          { confirmExit ? `Confirm: leave and get ${ nira(bond) } ${ sym } back` : 'Leave instead' }
        </Button>
        { confirmExit && <Button variant="link" onClick={ onKeep }>Keep the seat</Button> }
      </Flex>
    </Box>
  );
};

const NotConnected = () => (
  <Box maxW="640px">
    <Text mb={ 5 }>
      Connect the operator wallet, the one that sent the 100,000 NIRA bond, to see your validator, claim rewards and manage your node.
    </Text>
    <ConnectWallet/>
    <Text mt={ 8 } color="text.secondary">
      No validator yet? <Link href={ route({ pathname: '/validators/register' }) }>Register a validator</Link>
    </Text>
  </Box>
);

const NiraOperator = () => {
  const { address } = useAccount();
  const { disconnect } = useDisconnect();
  const enabled = Boolean(address);

  const rest = useApiQuery('general:nira_validator', {
    pathParams: { id: address },
    queryOptions: { enabled, refetchInterval: REFRESH_MS, retry: false },
  });
  const consensus = useApiQuery('general:nira_consensus', { queryOptions: { enabled, refetchInterval: REFRESH_MS } });
  const v = rest.data;
  const chain = useReadContract({
    address: STAKING, abi: STAKING_ABI, functionName: 'getValidator', args: [ BigInt(v?.id ?? 0) ],
    chainId: Number(config.chain.id), query: { enabled: Boolean(v), refetchInterval: REFRESH_MS },
  });
  const onDone = React.useCallback(() => {
    rest.refetch();
    chain.refetch();
  }, [ rest, chain ]);
  const { send, pending } = useOperatorTx(onDone);
  const balance = useBalance({ address, chainId: Number(config.chain.id), query: { enabled, refetchInterval: REFRESH_MS } });

  const [ duty, setDuty ] = React.useState('');
  const [ dutyPop, setDutyPop ] = React.useState('');
  const [ confirmExit, setConfirmExit ] = React.useState(false);
  const onDisconnect = React.useCallback(() => disconnect(), [ disconnect ]);
  const onKeep = React.useCallback(() => setConfirmExit(false), []);
  const onDutyChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => setDuty(e.target.value.trim()), []);
  const onDutyPopChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => setDutyPop(e.target.value.trim()), []);

  const id = BigInt(v?.id ?? 0);
  const claim = React.useCallback(() => send('Claim rewards', { address: RESERVE, abi: RESERVE_ABI, functionName: 'claim', args: [ id ] }), [ send, id ]);
  const changeDuty = React.useCallback(() => send('Change duty address',
    { address: STAKING, abi: STAKING_ABI, functionName: 'setDuty', args: [ duty, dutyPop as `0x${ string }` ] }), [ send, duty, dutyPop ]);
  const dutyOk = isAddress(duty) && /^0x[0-9a-fA-F]{130}$/.test(dutyPop);
  const topUp = chain.data ? BOND - chain.data.bond : ZERO;
  const unjail = React.useCallback(() => send('Unjail', { address: STAKING, abi: STAKING_ABI, functionName: 'unjail', value: topUp }), [ send, topUp ]);
  const exit = React.useCallback(() => {
    if (!confirmExit) {
      setConfirmExit(true);
      return;
    }
    setConfirmExit(false);
    send('Leave the validator set', { address: STAKING, abi: STAKING_ABI, functionName: 'requestExit' });
  }, [ confirmExit, send ]);
  const withdraw = React.useCallback(() => send('Withdraw bond', { address: STAKING, abi: STAKING_ABI, functionName: 'withdraw' }), [ send ]);

  const titleSecondRow = address ? (
    <Flex alignItems="center" gap={ 3 } flexWrap="wrap" textStyle="sm" color="text.secondary">
      <Text>Operator</Text>
      <AddressEntity address={{ hash: address }} truncation="constant"/>
      <Button size="xs" variant="link" onClick={ onDisconnect }>Disconnect</Button>
    </Flex>
  ) : undefined;

  if (!address) {
    return (<><PageTitle title="My validator"/><NotConnected/></>);
  }

  if (rest.isError && getErrorObjStatusCode(rest.error) === 404) {
    return (
      <>
        <PageTitle title="My validator" secondRow={ titleSecondRow }/>
        <Text mb={ 4 }>This wallet does not operate a validator.</Text>
        <Link href={ route({ pathname: '/validators/register' }) }>Register a validator with this wallet</Link>
      </>
    );
  }

  const c = consensus.data;
  const loading = !v || !c;
  const status = chain.data ? STATUS[chain.data.status] ?? v?.status ?? 'none' : v?.status ?? 'none';
  const tombstoned = Boolean(v?.tombstoned);
  const epoch = c?.epoch ?? 0;
  const height = c?.height ?? 0;
  const jailedUntil = chain.data?.jailedUntilEpoch ?? 0;
  const unbondEnd = Number(chain.data?.unbondEndHeight ?? 0);
  const accrued = BigInt(v?.accrued_rewards ?? 0);

  let now = '';
  if (status === 'pending') {
    now = `Joins the active set at epoch ${ v?.activation_epoch }. Your node must be synced and running by then.`;
  } else if (status === 'active') {
    now = v?.seated ?
      'In the committee: signing blocks and producing randomness this epoch.' :
      'Active: attesting checkpoints and waiting to be drawn into the committee.';
  } else if (status === 'jailed') {
    if (epoch < jailedUntil) {
      now = `Jailed until epoch ${ jailedUntil } (now ${ epoch }).`;
    } else {
      now = topUp > ZERO ?
        `The jail period is over. Unjail with a ${ nira(topUp) } NIRA top-up to restore the bond.` :
        'The jail period is over. Your node unjails itself once it is back online.';
    }
  } else if (status === 'exiting') {
    now = 'Leaving: the bond starts unbonding at the end of this epoch.';
  } else if (status === 'unbonding') {
    now = height < unbondEnd ?
      `The bond unlocks at block ${ unbondEnd.toLocaleString() }, ${ (unbondEnd - height).toLocaleString() } blocks from now.` :
      'The bond has unlocked. Withdraw it to the operator address.';
  } else if (status === 'withdrawn') {
    now = 'This validator has left and its bond was withdrawn.';
  }
  if (tombstoned) {
    now = 'Tombstoned for a double-sign: removed for good. ' + (status === 'withdrawn' ? '' : now);
  }

  return (
    <>
      <PageTitle title="My validator" secondRow={ titleSecondRow }/>
      <StatusHero v={ v } status={ status } tombstoned={ tombstoned } now={ now } loading={ loading } epoch={ epoch } height={ height }
        jailedUntil={ jailedUntil } unbondEnd={ unbondEnd } epochLen={ c ? c.next_epoch_height - c.epoch_start_height : 0 }
        bond={ chain.data?.bond ?? v?.bond }/>
      { status === 'jailed' && chain.data && c && (
        <Comeback bond={ chain.data.bond } topUp={ topUp } balance={ balance.data?.value } accrued={ accrued } epoch={ epoch }
          jailedUntil={ jailedUntil } epochLen={ c.next_epoch_height - c.epoch_start_height } height={ height } pending={ pending }
          confirmExit={ confirmExit } onUnjail={ unjail } onExit={ exit } onKeep={ onKeep }/>
      ) }

      <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={ 5 } mb={ 8 }>
        <Panel title="Rewards">
          <Skeleton loading={ loading } w="fit-content">
            <Text fontFamily="heading" fontWeight={ 700 } fontSize={{ base: '28px', lg: '36px' }} lineHeight="44px" fontVariantNumeric="tabular-nums">
              { nira(accrued) } { config.chain.currency.symbol }
            </Text>
          </Skeleton>
          <Text color="text.secondary" mb={ 5 }>Earned and not yet claimed. Rewards never expire.</Text>
          <Button onClick={ claim } loading={ pending === 'Claim rewards' } disabled={ accrued === ZERO || Boolean(pending) }>
            Claim rewards
          </Button>
          <Text textStyle="sm" color="text.secondary" mt={ 3 }>
            Paid to the operator address. Validators earn every epoch from blocks signed in the committee and from checkpoint attestations.
          </Text>
        </Panel>

        <Panel title="Node">
          <Row label="Committee seat"><Text>{ v?.seated ? 'Seated this epoch' : 'Not seated' }</Text></Row>
          <Row label="Blocks signed this epoch"><Text fontVariantNumeric="tabular-nums">{ v?.signed_this_epoch ?? '–' }</Text></Row>
          <Row label="Last signed block">
            { chain.data?.lastSigned ? <BlockEntity number={ Number(chain.data.lastSigned) }/> : <Text>–</Text> }
          </Row>
          <Row label="Ready for draw">
            <Text>{ v?.ready_for_epoch === undefined ? 'Not yet' : `Epoch ${ v.ready_for_epoch }` }</Text>
          </Row>
          <Row label="Duty address">{ v ? <AddressEntity address={{ hash: v.duty_address }} truncation="constant"/> : '–' }</Row>
          <Row label="Consensus address">{ v ? <AddressEntity address={{ hash: v.cons_address }} truncation="constant"/> : '–' }</Row>
          <Row label="Bond"><Text>{ nira(chain.data?.bond ?? v?.bond) } { config.chain.currency.symbol }</Text></Row>
        </Panel>
      </Grid>

      <Heading as="h2" fontFamily="heading" fontSize="20px" lineHeight="28px" fontWeight={ 600 } mb={ 4 }>Manage</Heading>
      <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={ 5 }>
        { status !== 'withdrawn' && !tombstoned && (
          <Panel title="Change duty address">
            <Text color="text.secondary" mb={ 4 }>
              Use this when the node&apos;s duty key is lost or leaked, or you move to a new server. On the node (or remote signer) run
              <code> nirad duty address</code> and <code>nirad duty pop --operator { address } --evm-chain-id { config.chain.id }</code>,
              and paste both results. The proof shows the key agreed to serve this wallet&apos;s validator.
            </Text>
            <Flex gap={ 3 } flexWrap="wrap">
              <Input value={ duty } onChange={ onDutyChange } placeholder="0x… new duty address" aria-label="New duty address" flex="1 1 260px" size="sm"/>
              <Input value={ dutyPop } onChange={ onDutyPopChange } placeholder="0x… proof (nirad duty pop)" aria-label="Duty key proof"
                flex="1 1 260px" size="sm"/>
              <Button onClick={ changeDuty } loading={ pending === 'Change duty address' } disabled={ !dutyOk || Boolean(pending) } size="sm">
                Change duty address
              </Button>
            </Flex>
          </Panel>
        ) }

        { [ 'pending', 'active' ].includes(status) && (
          <Panel title="Leave the validator set">
            <Text color="text.secondary" mb={ 4 }>
              The validator stops at the end of this epoch and the bond unbonds before it can be withdrawn. Claim rewards first or later; they stay yours.
            </Text>
            <Flex gap={ 3 } alignItems="center" flexWrap="wrap">
              <Button onClick={ exit } variant="outline" loading={ pending === 'Leave the validator set' } disabled={ Boolean(pending) }>
                { confirmExit ? 'Confirm: leave the validator set' : 'Leave the validator set' }
              </Button>
              { confirmExit && <Button variant="link" onClick={ onKeep }>Keep validating</Button> }
            </Flex>
          </Panel>
        ) }

        { status === 'unbonding' && (
          <Panel title="Withdraw bond">
            <Text color="text.secondary" mb={ 4 }>Sends the bond, { nira(chain.data?.bond) } { config.chain.currency.symbol }, to the operator address.</Text>
            <Button onClick={ withdraw } loading={ pending === 'Withdraw bond' } disabled={ height < unbondEnd || Boolean(pending) }>Withdraw bond</Button>
          </Panel>
        ) }
      </Grid>
    </>
  );
};

export default NiraOperator;
