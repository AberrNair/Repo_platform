#!/bin/bash
# fabric/scripts/teardown.sh — stop and clean up the FSV Lab Fabric network.
# WARNING: this deletes all blockchain data. Run bootstrap.sh again to restart.

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FABRIC_DIR="$(dirname "$SCRIPT_DIR")"

echo "[FSV] Stopping and removing all Fabric containers and volumes…"
cd "$FABRIC_DIR"
docker compose -f docker-compose-fabric.yaml down --volumes --remove-orphans

echo "[FSV] Removing generated artifacts…"
rm -rf "$FABRIC_DIR/crypto-material"
rm -rf "$FABRIC_DIR/channel-artifacts"
rm -f  "$FABRIC_DIR/connection-profile.json"
rm -f  "$FABRIC_DIR/${CHAINCODE_NAME}.tar.gz" 2>/dev/null || true

echo "[FSV] Removing chaincode Docker images…"
docker images | grep "repo_" | awk '{print $3}' | xargs docker rmi -f 2>/dev/null || true

echo "[FSV] Fabric network torn down. Run ./scripts/bootstrap.sh to restart."
