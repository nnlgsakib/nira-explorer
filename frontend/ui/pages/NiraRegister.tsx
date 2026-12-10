// Nira Chain modification (2026-12-05): new file. Register a validator: the node builds the
// registration (`nirad duty register-tx`), the operator wallet checks it and sends it with the bond.
// we use custom heading sizes here, as ui/home/HeroBanner does
// eslint-disable-next-line no-restricted-imports
import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import React from 'react';
import { decodeFunctionData, formatUnits, isAddressEqual } from 'viem';
import { useAccount, useBalance } from 'wagmi';

import { route } from 'nextjs-routes';

import config from 'configs/app';
import { Button } from 'toolkit/chakra/button';
import { Link } from 'toolkit/chakra/link';
import { Textarea } from 'toolkit/chakra/textarea';
import { BOND, ConnectWallet, STAKING, STAKING_ABI, useOperatorTx } from 'ui/nira/operator';
import CopyToClipboard from 'ui/shared/CopyToClipboard';
import PageTitle from 'ui/shared/Page/PageTitle';

interface Parsed {
  readonly args?: readonly [`0x${ string }`, `0x${ string }`, `0x${ string }`, `0x${ string }`];
  readonly problems: Array<string>;
}

function parse(text: string, operator: string | undefined, chainId: string): Parsed {
  let tx: Record<string, string>;
  try {
    tx = JSON.parse(text) as Record<string, string>;
  } catch {
    return { problems: [ 'This is not the JSON that `nirad duty register-tx` prints.' ] };
  }
  const problems: Array<string> = [];
  let args: Parsed['args'];
  try {
    const call = decodeFunctionData({ abi: STAKING_ABI, data: tx.data as `0x${ string }` });
    if (call.functionName === 'register') {
      args = call.args as Parsed['args'];
    }
  } catch {}
  if (!args) {
    problems.push('The data field is not a validator registration.');
  }
  if (!tx.to || tx.to.toLowerCase() !== STAKING) {
    problems.push(`It is not addressed to the staking contract ${ STAKING }.`);
  }
  if (tx.value !== BOND.toString()) {
    problems.push('Its bond is not 100,000 NIRA.');
  }
  if (operator && tx.from && !isAddressEqual(tx.from as `0x${ string }`, operator as `0x${ string }`)) {
    problems.push(`It was built for operator ${ tx.from }, not the connected wallet. Build it again with --operator ${ operator }.`);
  }
  if (tx.chain_id && !tx.chain_id.startsWith('nira_' + chainId)) {
    problems.push(`It was built for chain ${ tx.chain_id }.`);
  }
  return { args, problems };
}

const Step = ({ n, title, children }: { readonly n: number; readonly title: string; readonly children: React.ReactNode }) => (
  <Flex as="li" gap={ 4 } pb={ 8 } position="relative">
    <Flex w="32px" h="32px" borderRadius="full" borderWidth="1px" borderColor="border.divider" alignItems="center" justifyContent="center"
      fontFamily="heading" fontWeight={ 700 } flexShrink={ 0 } bg={{ _light: 'white', _dark: 'gray.900' }}>{ n }</Flex>
    <Box minW={ 0 } flex={ 1 } pt={ 1 }>
      <Text fontWeight={ 600 } mb={ 2 }>{ title }</Text>
      { children }
    </Box>
  </Flex>
);

const Command = ({ text }: { readonly text: string }) => (
  <Flex alignItems="center" gap={ 2 } bg={{ _light: 'gray.50', _dark: 'gray.800' }} borderRadius="md" px={ 3 } py={ 2 } fontFamily="mono" textStyle="sm"
    overflowX="auto" whiteSpace="nowrap">
    <Box flex={ 1 }>{ text }</Box>
    <CopyToClipboard text={ text }/>
  </Flex>
);

const NiraRegister = () => {
  const { address } = useAccount();
  const balance = useBalance({ address, chainId: Number(config.chain.id), query: { enabled: Boolean(address) } });
  const [ text, setText ] = React.useState('');
  const [ doneId, setDone ] = React.useState(false);
  const onText = React.useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value), []);
  const onDone = React.useCallback(() => setDone(true), []);
  const { send, pending } = useOperatorTx(onDone);

  const parsed = React.useMemo(() => text.trim() ? parse(text, address, String(config.chain.id)) : undefined, [ text, address ]);
  const short = balance.data && balance.data.value < BOND;
  const register = React.useCallback(() => parsed?.args &&
    send('Register validator', { address: STAKING, abi: STAKING_ABI, functionName: 'register', args: parsed.args, value: BOND }), [ parsed, send ]);
  const operator = address ?? '0xYourOperatorAddress';

  return (
    <>
      <PageTitle title="Register a validator"/>
      <Text color="text.secondary" mb={ 8 } maxW="70ch">
        A validator is a synced node plus a bond of 100,000 { config.chain.currency.symbol } from an operator wallet. The node holds only its
        duty key; the operator wallet owns the bond and the rewards and never touches the server.
      </Text>

      <Box as="ol" listStyleType="none" maxW="760px">
        <Step n={ 1 } title="Run a synced node">
          <Text color="text.secondary">
            Follow <Link href="https://github.com/nnlgsakib/nira-node" external>Run a node</Link> and wait until it has caught up with the chain.
          </Text>
        </Step>

        <Step n={ 2 } title="Connect the operator wallet">
          { address ? (
            <Text color="text.secondary">
              Connected: <Text as="span" fontFamily="mono" color="text.primary">{ address }</Text>.{ ' ' }
              Balance { balance.data ? Number(formatUnits(balance.data.value, 18)).toLocaleString(undefined, { maximumFractionDigits: 2 }) : '–' }{ ' ' }
              { config.chain.currency.symbol }
              { short && <Text as="span" color="text.error">; it needs at least 100,000 plus gas.</Text> }
            </Text>
          ) : <ConnectWallet/> }
        </Step>

        <Step n={ 3 } title="Build the registration on the node">
          <Text color="text.secondary" mb={ 3 }>
            It signs the operator address with the node&apos;s consensus key, so nobody can register your node under another address.
          </Text>
          <Command text={ `nirad duty register-tx --operator ${ operator } --home ~/.nira` }/>
        </Step>

        <Step n={ 4 } title="Paste the output and send the bond">
          <Textarea value={ text } onChange={ onText } rows={ 8 } fontFamily="mono" textStyle="sm" aria-label="Output of nirad duty register-tx"
            placeholder={ '{\n  "chain_id": "…",\n  "cons_pub_key": "0x…",\n  "data": "0x…",\n  …\n}' }/>
          { parsed && parsed.problems.length > 0 && (
            <Box as="ul" mt={ 3 } color="text.error" textStyle="sm" pl={ 5 }>
              { parsed.problems.map((p) => <li key={ p }>{ p }</li>) }
            </Box>
          ) }
          { parsed?.args && parsed.problems.length === 0 && (
            <Box mt={ 3 } textStyle="sm" color="text.secondary">
              <Text>Consensus key <Text as="span" fontFamily="mono" wordBreak="break-all">{ parsed.args[0] }</Text></Text>
              <Text>Duty address <Text as="span" fontFamily="mono">{ parsed.args[2] }</Text></Text>
            </Box>
          ) }
          <Flex mt={ 4 } gap={ 4 } alignItems="center" flexWrap="wrap">
            <Button onClick={ register } loading={ Boolean(pending) }
              disabled={ !address || !parsed?.args || parsed.problems.length > 0 || Boolean(short) }>
              Register and bond 100,000 { config.chain.currency.symbol }
            </Button>
            { doneId && <Link href={ route({ pathname: '/validators/me' }) }>Registered. Open My validator</Link> }
          </Flex>
        </Step>
      </Box>

      <Heading as="h2" fontFamily="heading" fontSize="20px" lineHeight="28px" fontWeight={ 600 } mb={ 3 }>After registering</Heading>
      <Text color="text.secondary" maxW="70ch">
        The validator is pending until the end of the epoch, then active: the node attests checkpoints on its own and can be drawn into
        the committee. Rewards build up from then on; claim them on My validator.
      </Text>
    </>
  );
};

export default NiraRegister;
