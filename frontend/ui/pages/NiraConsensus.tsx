// Nira Chain modification (2026-12-05): new file. Epoch, committee, randomness, finality and supply.
import { Box, Grid } from '@chakra-ui/react';
import React from 'react';

import useApiQuery from 'lib/api/useApiQuery';
import { Badge } from 'toolkit/chakra/badge';
import { Heading } from 'toolkit/chakra/heading';
import { TableBody, TableCell, TableColumnHeader, TableHeaderSticky, TableRoot, TableRow } from 'toolkit/chakra/table';
import NiraValidatorsTable from 'ui/nira/NiraValidatorsTable';
import { NIRA_VALIDATORS } from 'ui/nira/stubs';
import DataFetchAlert from 'ui/shared/DataFetchAlert';
import BlockEntity from 'ui/shared/entities/block/BlockEntity';
import PageTitle from 'ui/shared/Page/PageTitle';
import StatsWidget from 'ui/shared/stats/StatsWidget';
import NativeCoinValue from 'ui/shared/value/NativeCoinValue';

const REFRESH = 5_000;
const opts = { refetchInterval: REFRESH };

const Section = ({ title, children }: { readonly title: string; readonly children: React.ReactNode }) => (
  <Box mt={ 8 }>
    <Heading level="2" mb={ 3 }>{ title }</Heading>
    { children }
  </Box>
);

const NiraConsensus = () => {
  const consensus = useApiQuery('general:nira_consensus', { queryOptions: opts });
  const chain = useApiQuery('general:nira_chain', { queryOptions: opts });
  const committee = useApiQuery('general:nira_committee', {
    queryOptions: { ...opts, placeholderData: { epoch: 0, blocks_recorded_in_epoch: 0, members: NIRA_VALIDATORS } },
  });
  const checkpoints = useApiQuery('general:nira_checkpoints', { queryParams: { limit: 20 }, queryOptions: opts });
  const supply = useApiQuery('general:nira_supply', { queryOptions: opts });
  const rewards = useApiQuery('general:nira_rewards', { queryOptions: opts });

  if (consensus.isError) {
    return <><PageTitle title="Consensus"/><DataFetchAlert/></>;
  }
  const c = consensus.data;
  const loading = !c || !chain.data;
  const stat = (label: string, value: React.ReactNode, hint?: string) => (
    <StatsWidget label={ label } value={ value } hint={ hint } isLoading={ loading }/>
  );
  const coin = (v?: string) => <NativeCoinValue amount={ v ?? '0' } loading={ !v }/>;

  return (
    <>
      <PageTitle title="Consensus"/>
      <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }} gap={ 3 }>
        { stat('Epoch', c?.epoch ?? '-', `${ chain.data?.epoch_length ?? '-' } blocks per epoch`) }
        { stat('Next epoch at block', c?.next_epoch_height ?? '-', `${ c ? c.next_epoch_height - c.height : '-' } blocks to go`) }
        { stat('Committee', c ? `${ c.committee_size } / ${ c.committee_max_size }` : '-', 'Validators producing blocks this epoch') }
        { stat('Active validators', c ? `${ c.active_validators } / ${ c.total_registered }` : '-',
          c ? `${ c.pending_activations } pending activation, ${ c.pending_exits } pending exit` : undefined) }
        { stat('Last finalized block', c?.last_finalized_height ?? '-', `Checkpoint every ${ chain.data?.fin_interval ?? '-' } blocks`) }
        { stat('Finality lag', c ? `${ c.finality_lag_blocks } blocks` : '-') }
        { stat('Randomness reveals', c ? `${ c.randomness.reveals_this_epoch } / ${ c.randomness.commits_this_epoch }` : '-',
          'Reveals this epoch of the commitments made for it; a missing reveal costs 1% of the bond') }
        { stat('Commitments for next epoch', c?.randomness.commits_for_next_epoch ?? '-') }
      </Grid>

      <Section title={ `Committee of epoch ${ committee.data?.epoch ?? '' }` }>
        { committee.data && <NiraValidatorsTable data={ committee.data.members } isLoading={ committee.isPlaceholderData }/> }
      </Section>

      <Section title="Finality checkpoints">
        <Box overflowX="auto">
          <TableRoot minW="700px">
            <TableHeaderSticky top={ 0 }>
              <TableRow>
                <TableColumnHeader>Block</TableColumnHeader>
                <TableColumnHeader>Status</TableColumnHeader>
                <TableColumnHeader isNumeric>Attestations</TableColumnHeader>
                <TableColumnHeader isNumeric>Quorum</TableColumnHeader>
                <TableColumnHeader isNumeric>Window ends at</TableColumnHeader>
              </TableRow>
            </TableHeaderSticky>
            <TableBody>
              { (checkpoints.data ?? []).map((cp) => (
                <TableRow key={ cp.height }>
                  <TableCell><BlockEntity number={ cp.height } hash={ cp.hash }/></TableCell>
                  <TableCell>
                    <Badge colorPalette={ cp.final ? 'green' : 'orange' }>{ cp.final ? 'final' : 'collecting' }</Badge>
                  </TableCell>
                  <TableCell isNumeric>{ cp.attestations } / { cp.eligible }</TableCell>
                  <TableCell isNumeric>{ cp.quorum_needed }</TableCell>
                  <TableCell isNumeric>{ cp.window_end_height }</TableCell>
                </TableRow>
              )) }
            </TableBody>
          </TableRoot>
        </Box>
      </Section>

      <Section title="Supply and rewards">
        <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }} gap={ 3 }>
          <StatsWidget label="Total supply" value={ coin(supply.data?.total) } hint="Fixed: no inflation"/>
          <StatsWidget label="Circulating" value={ coin(supply.data?.circulating) } hint="Total minus reserve and bonds"/>
          <StatsWidget label="Bonded" value={ coin(supply.data?.bonded) }/>
          <StatsWidget label="Reward reserve" value={ coin(supply.data?.reserve) } hint="Pays block and attestation rewards"/>
          <StatsWidget label="Unclaimed rewards" value={ coin(rewards.data?.unclaimed_accrued) }/>
          <StatsWidget label="Attester budget per checkpoint" value={ coin(rewards.data?.attester_budget_per_checkpoint) }/>
        </Grid>
      </Section>
    </>
  );
};

export default NiraConsensus;
