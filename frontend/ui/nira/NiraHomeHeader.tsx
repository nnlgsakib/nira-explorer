// Nira Chain modification (2026-12-05): new file. Home header: one panel with the search bar, the
// committee, and the epoch strip (one cell per block of the current epoch: finalized, awaiting
// finality, still to come; ticks at finality checkpoints), over a band of chain figures.
// we use custom heading sizes here, as ui/home/HeroBanner does
// eslint-disable-next-line no-restricted-imports
import { Box, Flex, Grid, Heading, Text } from '@chakra-ui/react';
import React from 'react';

import { route } from 'nextjs-routes';

import config from 'configs/app';
import useApiQuery from 'lib/api/useApiQuery';
import { Link } from 'toolkit/chakra/link';
import { Skeleton } from 'toolkit/chakra/skeleton';
import SearchBar from 'ui/snippets/searchBar/SearchBarDesktop';
import SearchBarMobile from 'ui/snippets/searchBar/SearchBarMobile';

const REFRESH_MS = 3_000;
const MAX_CELLS = 120; // mainnet epochs have 1,800 blocks: one cell then stands for 15
const MINT = '#1BEC8A';
const TEAL = '#128AA3';
const EMPTY = { _light: '#E5EAEE', _dark: '#171E28' };
const TICK = { _light: '#8C97A4', _dark: '#3A4655' };
const CELL_BG = { 'final': MINT, done: TEAL, next: EMPTY } as const;

const fmt = (n: number | string | undefined): string => (n === undefined ? '–' : Number(n).toLocaleString());

const Swatch = ({ color }: { readonly color: string }) => (
  <Box as="span" display="inline-block" w="10px" h="10px" borderRadius="2px" bg={ color } mr={ 2 } verticalAlign="-1px"/>
);

interface FigureProps {
  readonly value: string;
  readonly label: string;
  readonly loading: boolean;
}

const Figure = ({ value, label, loading }: FigureProps) => (
  <Box px={{ base: 4, lg: 5 }} py={ 4 } borderColor="border.divider" borderLeftWidth={{ base: 0, lg: '1px' }} _first={{ borderLeftWidth: 0 }}>
    <Skeleton loading={ loading } w="fit-content" minW="48px">
      <Text fontFamily="heading" fontWeight={ 600 } fontSize="lg" lineHeight="28px" fontVariantNumeric="tabular-nums">{ value }</Text>
    </Skeleton>
    <Text textStyle="sm" color="text.secondary">{ label }</Text>
  </Box>
);

const NiraHomeHeader = () => {
  const opts = { refetchInterval: REFRESH_MS };
  const stats = useApiQuery('general:stats', { queryOptions: opts });
  const consensus = useApiQuery('general:nira_consensus', { queryOptions: opts });
  const chain = useApiQuery('general:nira_chain', { queryOptions: { refetchInterval: 60_000 } });

  const s = stats.data;
  const c = consensus.data;
  const len = chain.data?.epoch_length ?? 0;
  const finInterval = chain.data?.fin_interval ?? 0;
  const loading = !s || !c || !len;

  const per = Math.max(1, Math.ceil(len / MAX_CELLS));
  const cells = React.useMemo(() => {
    if (!c || !len) {
      return [];
    }
    return Array.from({ length: Math.ceil(len / per) }, (_, i) => {
      const first = c.epoch_start_height + i * per;
      const last = first + per - 1; // the blocks this cell stands for
      let state: keyof typeof CELL_BG = 'next';
      if (last <= c.last_finalized_height) {
        state = 'final';
      } else if (first <= c.height) {
        state = 'done';
      }
      return {
        state,
        head: first <= c.height && c.height <= last,
        tick: finInterval > 0 && (i + 1) * per % finInterval === 0,
      };
    });
  }, [ c, len, per, finInterval ]);

  const inEpoch = c && len ? Math.min(c.height - c.epoch_start_height + 1, len) : 0;
  const gas = s?.gas_prices?.average?.price;
  const awaiting = c ? c.height - c.last_finalized_height : 0;

  return (
    <Box borderWidth="1px" borderColor="border.divider" borderRadius="lg" bg={{ _light: 'white', _dark: 'gray.900' }} overflow="hidden">
      <Box px={{ base: 4, lg: 6 }} pt={{ base: 5, lg: 6 }} pb={ 5 }>
        <Grid templateColumns={{ base: '1fr', lg: 'minmax(0, 1fr) 280px' }} gap={{ base: 5, lg: 10 }} alignItems="start">
          <Box>
            <Heading
              as="h1"
              fontFamily="heading"
              fontSize={{ base: '22px', lg: '30px' }}
              lineHeight={{ base: '28px', lg: '36px' }}
              fontWeight={ 700 }
              mb={ 4 }
            >
              { config.chain.name } explorer
            </Heading>
            <Box display={{ base: 'flex', lg: 'none' }}><SearchBarMobile isHeroBanner/></Box>
            <Box display={{ base: 'none', lg: 'flex' }} maxW="760px"><SearchBar isHeroBanner/></Box>
          </Box>
          <Box>
            <Flex justifyContent="space-between" alignItems="baseline" mb={ 2 }>
              <Text fontWeight={ 600 }>Committee</Text>
              <Link href={ route({ pathname: '/consensus' }) } textStyle="sm">Consensus details</Link>
            </Flex>
            <Flex gap="3px" mb={ 2 }>
              { Array.from({ length: c?.committee_max_size ?? 7 }, (_, i) => (
                <Box key={ i } flex={ 1 } h="14px" borderRadius="2px" bg={ c && i < c.committee_size ? MINT : EMPTY }/>
              )) }
            </Flex>
            <Skeleton loading={ !c }>
              <Text textStyle="sm" color="text.secondary">
                { c ? `${ c.committee_size } of ${ c.committee_max_size } seats filled` : 'Seats' }
              </Text>
              <Text textStyle="sm" color="text.secondary">
                { c ? `${ c.randomness.reveals_this_epoch } of ${ c.randomness.commits_this_epoch } randomness reveals in` : 'Reveals' }
              </Text>
            </Skeleton>
          </Box>
        </Grid>

        <Flex mt={{ base: 6, lg: 8 }} mb={ 3 } alignItems="baseline" columnGap={ 4 } rowGap={ 1 } flexWrap="wrap">
          <Skeleton loading={ !c }>
            <Text fontFamily="heading" fontWeight={ 700 } fontSize={{ base: '24px', lg: '32px' }} lineHeight="36px" fontVariantNumeric="tabular-nums">
              Block { fmt(c?.height) }
            </Text>
          </Skeleton>
          <Text color="text.secondary">
            { c ? `epoch ${ c.epoch }, block ${ inEpoch } of ${ len }` : '' }
          </Text>
        </Flex>

        <Box aria-hidden>
          <Flex gap={{ base: '1px', lg: '2px' }} h="28px">
            { cells.map((cell, i) => (
              <Box
                key={ i }
                flex={ 1 }
                borderRadius="2px"
                bg={ CELL_BG[cell.state] }
                transition="background-color 0.6s cubic-bezier(0.23, 1, 0.32, 1)"
                animation={ cell.head ? 'niraHead 1.4s ease-in-out infinite' : undefined }
                _motionReduce={{ animation: 'none', transition: 'none' }}
              />
            )) }
          </Flex>
          <Flex gap={{ base: '1px', lg: '2px' }} h="6px" mt="3px">
            { cells.map((cell, i) => (
              <Box key={ i } flex={ 1 } display="flex" justifyContent="flex-end">
                { cell.tick && <Box w="1px" h="100%" bg={ TICK }/> }
              </Box>
            )) }
          </Flex>
        </Box>

        <Flex mt={ 2 } textStyle="sm" color="text.secondary" columnGap={ 6 } rowGap={ 1 } flexWrap="wrap">
          <Text><Swatch color={ MINT }/>Finalized to block { fmt(c?.last_finalized_height) }</Text>
          <Text><Swatch color={ TEAL }/>{ awaiting } { awaiting === 1 ? 'block' : 'blocks' } awaiting finality</Text>
          <Text>Ticks mark checkpoints, every { finInterval || '–' } blocks</Text>
          <Text ml={{ base: 0, lg: 'auto' }}>Next epoch at block { fmt(c?.next_epoch_height) }</Text>
        </Flex>
      </Box>

      <Grid
        templateColumns={{ base: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(6, 1fr)' }}
        borderTopWidth="1px"
        borderColor="border.divider"
      >
        <Figure value={ fmt(s?.total_blocks) } label="Blocks" loading={ loading }/>
        <Figure value={ s ? `${ (s.average_block_time / 1000).toFixed(1) } s` : '–' } label="Block time" loading={ loading }/>
        <Figure value={ fmt(s?.total_transactions) } label="Transactions" loading={ loading }/>
        <Figure
          value={ gas ? `${ Number(gas).toLocaleString(undefined, { maximumFractionDigits: 2 }) } Gwei` : '–' }
          label="Gas price"
          loading={ loading }
        />
        <Figure value={ fmt(s?.total_addresses) } label="Addresses" loading={ loading }/>
        <Figure value={ c ? `${ c.active_validators } of ${ c.total_registered }` : '–' } label="Validators active" loading={ loading }/>
      </Grid>
    </Box>
  );
};

export default React.memo(NiraHomeHeader);
