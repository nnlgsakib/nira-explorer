// Nira Chain modification (2026-12-05): new file.
import { Box, Text } from '@chakra-ui/react';
import React from 'react';

import useApiQuery from 'lib/api/useApiQuery';
import NiraValidatorsTable from 'ui/nira/NiraValidatorsTable';
import { NIRA_VALIDATORS } from 'ui/nira/stubs';
import DataListDisplay from 'ui/shared/DataListDisplay';
import PageTitle from 'ui/shared/Page/PageTitle';

const PAGE = 200; // the node's max page; ponytail: first 200 only, follow next_from when the set grows past it

const ValidatorsNira = () => {
  const { data, isError, isPlaceholderData } = useApiQuery('general:nira_validators', {
    queryParams: { limit: PAGE },
    queryOptions: { placeholderData: { validators: NIRA_VALIDATORS, total_registered: 7 }, refetchInterval: 10_000 },
  });

  return (
    <Box>
      <PageTitle title="Validators"/>
      { data && !isPlaceholderData && (
        <Text color="text.secondary" mb={ 4 }>
          { data.total_registered } registered, { data.validators.filter((v) => v.status === 'active').length } active,{ ' ' }
          { data.validators.filter((v) => v.seated).length } in the committee
          { data.next_from ? ` (first ${ PAGE } shown)` : '' }
        </Text>
      ) }
      <DataListDisplay isError={ isError } itemsNum={ data?.validators.length } emptyText="There are no validators.">
        { data && <NiraValidatorsTable data={ data.validators } isLoading={ isPlaceholderData }/> }
      </DataListDisplay>
    </Box>
  );
};

export default ValidatorsNira;
