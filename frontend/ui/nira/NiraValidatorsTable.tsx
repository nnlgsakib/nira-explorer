// Nira Chain modification (2026-12-05): new file.
import { Box } from '@chakra-ui/react';
import React from 'react';

import type { NiraValidator } from 'types/api/nira';

import { Badge } from 'toolkit/chakra/badge';
import { Skeleton } from 'toolkit/chakra/skeleton';
import { TableBody, TableCell, TableColumnHeader, TableHeaderSticky, TableRoot, TableRow } from 'toolkit/chakra/table';
import AddressEntity from 'ui/shared/entities/address/AddressEntity';
import ValidatorEntity from 'ui/shared/entities/validator/ValidatorEntity';
import NativeCoinValue from 'ui/shared/value/NativeCoinValue';

const STATUS_COLOR: Record<string, 'green' | 'red' | 'orange' | 'gray'> = { active: 'green', jailed: 'red', pending: 'orange' };

interface Props {
  readonly data: ReadonlyArray<NiraValidator>;
  readonly isLoading?: boolean;
}

export const NiraStatus = ({ v, isLoading }: { readonly v: NiraValidator; readonly isLoading?: boolean }): React.JSX.Element => (
  <Skeleton loading={ isLoading } display="inline-flex" gap={ 1 }>
    <Badge colorPalette={ STATUS_COLOR[v.status] ?? 'gray' }>{ v.tombstoned ? 'tombstoned' : v.status }</Badge>
    { v.seated && <Badge colorPalette="blue">committee</Badge> }
  </Skeleton>
);

const NiraValidatorsTable = ({ data, isLoading }: Props) => (
  <Box overflowX="auto">
    <TableRoot minW="900px">
      <TableHeaderSticky top={ 0 }>
        <TableRow>
          <TableColumnHeader width="8%">ID</TableColumnHeader>
          <TableColumnHeader width="32%">Operator</TableColumnHeader>
          <TableColumnHeader width="22%">Status</TableColumnHeader>
          <TableColumnHeader width="18%" isNumeric>Signed this epoch</TableColumnHeader>
          <TableColumnHeader width="20%" isNumeric>Bond</TableColumnHeader>
        </TableRow>
      </TableHeaderSticky>
      <TableBody>
        { data.map((v, i) => (
          <TableRow key={ v.id + (isLoading ? `_${ i }` : '') }>
            <TableCell verticalAlign="middle">
              <ValidatorEntity id={ String(v.id) } isLoading={ isLoading } fontWeight={ 700 } noCopy/>
            </TableCell>
            <TableCell verticalAlign="middle">
              <AddressEntity address={{ hash: v.operator }} isLoading={ isLoading } truncation="constant"/>
            </TableCell>
            <TableCell verticalAlign="middle"><NiraStatus v={ v } isLoading={ isLoading }/></TableCell>
            <TableCell verticalAlign="middle" isNumeric>
              <Skeleton loading={ isLoading } display="inline-block">{ v.signed_this_epoch }</Skeleton>
            </TableCell>
            <TableCell verticalAlign="middle" isNumeric>
              <NativeCoinValue amount={ v.bond } loading={ isLoading }/>
            </TableCell>
          </TableRow>
        )) }
      </TableBody>
    </TableRoot>
  </Box>
);

export default React.memo(NiraValidatorsTable);
