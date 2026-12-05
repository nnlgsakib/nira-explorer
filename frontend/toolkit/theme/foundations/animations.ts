export const keyframes = {
  fromLeftToRight: {
    from: {
      left: '0%',
      transform: 'translateX(0%)',
    },
    to: {
      left: '100%',
      transform: 'translateX(-100%)',
    },
  },
  // Nira Chain modification (2026-12-05): the head block of the epoch strip on the home page
  niraHead: {
    '0%, 100%': { opacity: 1 },
    '50%': { opacity: 0.35 },
  },
  skeletonShimmer: {
    from: {
      transform: 'translateX(-100%)',
    },
    to: {
      transform: 'translateX(100%)',
    },
  },
};
