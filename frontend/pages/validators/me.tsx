// Nira Chain modification (2026-12-05): new page.
import type { NextPage } from 'next';
import dynamic from 'next/dynamic';
import React from 'react';

import PageNextJs from 'nextjs/PageNextJs';

const NiraOperator = dynamic(() => import('ui/pages/NiraOperator'), { ssr: false });

const Page: NextPage = () => (
  <PageNextJs pathname="/validators/me">
    <NiraOperator/>
  </PageNextJs>
);

export default Page;

export { niraConsensus as getServerSideProps } from 'nextjs/getServerSideProps/main';
