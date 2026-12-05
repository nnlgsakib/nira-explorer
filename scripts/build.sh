#!/usr/bin/env bash
# Build the explorer images: nira-blockscout (backend) and nira-blockscout-frontend.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG=${TAG:-dev}
docker build -f backend/docker/Dockerfile --build-arg RELEASE_VERSION=10.2.6 \
  --build-arg BLOCKSCOUT_VERSION=v10.2.6-nira -t "nira-blockscout:$TAG" backend
docker build --build-arg GIT_TAG=v2.7.2-nira -t "nira-blockscout-frontend:$TAG" frontend
