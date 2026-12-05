// Nira Chain modification (2026-12-05): new file.
import { useRouter } from 'next/router';
import React from 'react';

import useApiQuery from 'lib/api/useApiQuery';
import throwOnResourceLoadError from 'lib/errors/throwOnResourceLoadError';
import getQueryParamString from 'lib/router/getQueryParamString';
import { Skeleton } from 'toolkit/chakra/skeleton';
import { NiraStatus } from 'ui/nira/NiraValidatorsTable';
import { NIRA_VALIDATOR } from 'ui/nira/stubs';
import * as DetailedInfo from 'ui/shared/DetailedInfo/DetailedInfo';
import AddressEntity from 'ui/shared/entities/address/AddressEntity';
import BlockEntity from 'ui/shared/entities/block/BlockEntity';
import HashStringShortenDynamic from 'ui/shared/HashStringShortenDynamic';
import PageTitle from 'ui/shared/Page/PageTitle';
import NativeCoinValue from 'ui/shared/value/NativeCoinValue';

const ValidatorNira = () => {
  const id = getQueryParamString(useRouter().query.id);
  const query = useApiQuery('general:nira_validator', {
    pathParams: { id },
    queryOptions: { placeholderData: NIRA_VALIDATOR, refetchInterval: 10_000 },
  });
  throwOnResourceLoadError(query);
  const { data } = query;
  const isLoading = query.isPlaceholderData;
  if (!data) {
    return null;
  }

  const item = (label: string, hint: string, value: React.ReactNode) => (
    <>
      <DetailedInfo.ItemLabel hint={ hint } isLoading={ isLoading }>{ label }</DetailedInfo.ItemLabel>
      <DetailedInfo.ItemValue>{ value }</DetailedInfo.ItemValue>
    </>
  );
  const text = (v: React.ReactNode) => <Skeleton loading={ isLoading } display="inline">{ v }</Skeleton>;

  return (
    <>
      <PageTitle title={ `Validator #${ isLoading ? id : data.id }` }/>
      <DetailedInfo.Container>
        { item('Status', 'Active validators can be drawn into the committee; jailed ones lost 1% and must unjail',
          <NiraStatus v={ data } isLoading={ isLoading }/>) }
        { item('Operator', 'Owns the bond, receives the rewards', <AddressEntity address={{ hash: data.operator }} isLoading={ isLoading }/>) }
        { item('Duty address', 'Hot key that signs commits, reveals and attestations',
          <AddressEntity address={{ hash: data.duty_address }} isLoading={ isLoading }/>) }
        { item('Consensus address', 'CometBFT address; blocks it proposes show it as the miner',
          <AddressEntity address={{ hash: data.cons_address }} isLoading={ isLoading }/>) }
        { item('Consensus key', 'ed25519 public key',
          <Skeleton loading={ isLoading } overflow="hidden"><HashStringShortenDynamic hash={ data.cons_pub_key }/></Skeleton>) }
        { item('Bond', 'Locked stake', <NativeCoinValue amount={ data.bond } loading={ isLoading }/>) }
        { data.accrued_rewards !== undefined &&
          item('Accrued rewards', 'Earned and not yet claimed', <NativeCoinValue amount={ data.accrued_rewards } loading={ isLoading }/>) }
        { item('Activation epoch', 'Epoch it became active', text(data.activation_epoch)) }
        { item('Active since', 'Block it became active', <BlockEntity number={ data.active_since_height } isLoading={ isLoading }/>) }
        { data.ready_for_epoch !== undefined &&
          item('Ready for epoch', 'Has a randomness commitment and can be drawn from this epoch', text(data.ready_for_epoch)) }
        { item('Signed this epoch', 'Blocks of the current epoch with its signature', text(data.signed_this_epoch)) }
      </DetailedInfo.Container>
    </>
  );
};

export default ValidatorNira;
