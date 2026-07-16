#!/bin/bash
# fabric/scripts/bootstrap.sh
#
# FSV Lab Hyperledger Fabric Network Bootstrap Script
#
# WHAT THIS DOES (in order):
#   1. Checks prerequisites (Docker, Fabric binaries)
#   2. Downloads Hyperledger Fabric binaries (peer, orderer, configtxgen, etc.)
#   3. Generates all crypto material (certificates, keys) for 3 orgs
#   4. Generates the genesis block and channel transaction
#   5. Starts all Docker containers (orderer + 3 peers + 3 CAs + 3 CouchDBs)
#   6. Creates the repochannel channel
#   7. Joins all peers to the channel
#   8. Builds and packages the Go chaincode
#   9. Installs chaincode on all peers
#  10. Approves and commits the chaincode definition
#  11. Writes a connection profile for the Node.js backend
#
# PREREQUISITES:
#   - Docker Desktop (running)
#   - Go 1.21+
#   - curl, tar (to download Fabric binaries)
#
# USAGE:
#   cd fabric
#   chmod +x scripts/bootstrap.sh
#   ./scripts/bootstrap.sh

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FABRIC_DIR="$(dirname "$SCRIPT_DIR")"
ROOT_DIR="$(dirname "$FABRIC_DIR")"

FABRIC_VERSION="2.5.4"
CA_VERSION="1.5.7"
CHANNEL_NAME="repochannel"
CHAINCODE_NAME="repo"
CHAINCODE_VERSION="1.0"
CHAINCODE_SEQUENCE="1"

BIN_DIR="$FABRIC_DIR/bin"
CONFIG_DIR="$FABRIC_DIR/config"
CRYPTO_DIR="$FABRIC_DIR/crypto-material"

GREEN="\033[0;32m"; YELLOW="\033[1;33m"; RED="\033[0;31m"; NC="\033[0m"
log()  { echo -e "${GREEN}[FSV] $1${NC}"; }
warn() { echo -e "${YELLOW}[FSV] $1${NC}"; }
err()  { echo -e "${RED}[FSV] ERROR: $1${NC}"; exit 1; }

# ---------------------------------------------------------------------------
# Step 1 — Check prerequisites
# ---------------------------------------------------------------------------
log "Step 1: Checking prerequisites…"

docker info > /dev/null 2>&1 || err "Docker is not running. Start Docker Desktop and retry."
go version > /dev/null 2>&1 || err "Go is not installed. Install Go 1.21+ from https://go.dev/dl/"

log "  Docker: OK"
log "  Go: $(go version | awk '{print $3}')"

# ---------------------------------------------------------------------------
# Step 2 — Download Fabric binaries if not present
# ---------------------------------------------------------------------------
if [ ! -f "$BIN_DIR/peer" ]; then
  log "Step 2: Downloading Hyperledger Fabric v${FABRIC_VERSION} binaries…"
  mkdir -p "$BIN_DIR"
  cd "$FABRIC_DIR"
  
  ARCH=$(uname -m)
  OS=$(uname -s | tr '[:upper:]' '[:lower:]')
  
  if [ "$ARCH" = "arm64" ] || [ "$ARCH" = "aarch64" ]; then
    ARCH="arm64"
  else
    ARCH="amd64"
  fi
  
  FABRIC_URL="https://github.com/hyperledger/fabric/releases/download/v${FABRIC_VERSION}/hyperledger-fabric-${OS}-${ARCH}-${FABRIC_VERSION}.tar.gz"
  
  curl -sSL "$FABRIC_URL" | tar -xz -C "$FABRIC_DIR"
  log "  Fabric binaries downloaded to $BIN_DIR"
else
  log "Step 2: Fabric binaries already present — skipping download."
fi

export PATH="$BIN_DIR:$PATH"

# ---------------------------------------------------------------------------
# Step 3 — Generate crypto material
# ---------------------------------------------------------------------------
log "Step 3: Generating crypto material for 3 organizations…"
rm -rf "$CRYPTO_DIR"
mkdir -p "$CRYPTO_DIR"

cryptogen generate \
  --config="$CONFIG_DIR/crypto-config.yaml" \
  --output="$CRYPTO_DIR"

log "  Certificates generated for: FSVLabMSP, BorrowerOrgMSP, LenderOrgMSP, OrdererMSP"

# ---------------------------------------------------------------------------
# Step 4 — Generate genesis block and channel tx
# ---------------------------------------------------------------------------
log "Step 4: Generating genesis block and channel transaction…"
mkdir -p "$FABRIC_DIR/channel-artifacts"

# Genesis block for the orderer
configtxgen \
  -profile RepoNetworkGenesis \
  -channelID system-channel \
  -outputBlock "$FABRIC_DIR/channel-artifacts/genesis.block" \
  -configPath "$CONFIG_DIR" 2>/dev/null

# Channel creation transaction
configtxgen \
  -profile RepoChannel \
  -outputCreateChannelTx "$FABRIC_DIR/channel-artifacts/${CHANNEL_NAME}.tx" \
  -channelID "$CHANNEL_NAME" \
  -configPath "$CONFIG_DIR" 2>/dev/null

# Anchor peer updates for each org
for org in FSVLab BorrowerOrg LenderOrg; do
  configtxgen \
    -profile RepoChannel \
    -outputAnchorPeersUpdate "$FABRIC_DIR/channel-artifacts/${org}MSPanchors.tx" \
    -channelID "$CHANNEL_NAME" \
    -asOrg "${org}MSP" \
    -configPath "$CONFIG_DIR" 2>/dev/null
done

log "  Genesis block and channel artifacts created."

# ---------------------------------------------------------------------------
# Step 5 — Start Docker containers
# ---------------------------------------------------------------------------
log "Step 5: Starting Fabric network containers…"
cd "$FABRIC_DIR"

docker compose -f docker-compose-fabric.yaml down --volumes --remove-orphans 2>/dev/null || true
docker compose -f docker-compose-fabric.yaml up -d

log "  Waiting 10 seconds for containers to start…"
sleep 10

# Verify all containers running
EXPECTED=10  # 1 orderer + 3 peers + 3 CouchDB + 3 CA
RUNNING=$(docker compose -f docker-compose-fabric.yaml ps --format json 2>/dev/null | python3 -c "import sys,json; data=sys.stdin.read(); print(len([x for x in json.loads('['+data.replace('}\n{','},{').replace('\n','') +']') if x.get('State')=='running']))" 2>/dev/null || echo "0")
log "  Containers running: $RUNNING / $EXPECTED"

# ---------------------------------------------------------------------------
# Step 6 — Create channel
# ---------------------------------------------------------------------------
log "Step 6: Creating channel '${CHANNEL_NAME}'…"

FSVLAB_ADMIN_MSP="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp"
FSVLAB_TLS_CA="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem"
ORDERER_TLS_CA="$CRYPTO_DIR/ordererOrganizations/fsvlab.local/orderers/orderer.fsvlab.local/msp/tlscacerts/tlsca.fsvlab.local-cert.pem"

CORE_PEER_TLS_ENABLED=true \
CORE_PEER_LOCALMSPID=FSVLabMSP \
CORE_PEER_TLS_ROOTCERT_FILE="$FSVLAB_TLS_CA" \
CORE_PEER_MSPCONFIGPATH="$FSVLAB_ADMIN_MSP" \
CORE_PEER_ADDRESS=localhost:7051 \
peer channel create \
  -o localhost:7050 \
  -c "$CHANNEL_NAME" \
  -f "$FABRIC_DIR/channel-artifacts/${CHANNEL_NAME}.tx" \
  --outputBlock "$FABRIC_DIR/channel-artifacts/${CHANNEL_NAME}.block" \
  --tls --cafile "$ORDERER_TLS_CA"

log "  Channel '${CHANNEL_NAME}' created."

# ---------------------------------------------------------------------------
# Step 7 — Join all peers to the channel
# ---------------------------------------------------------------------------
log "Step 7: Joining all peers to '${CHANNEL_NAME}'…"

join_peer() {
  local msp_id=$1 peer_addr=$2 tls_ca=$3 admin_msp=$4
  CORE_PEER_TLS_ENABLED=true \
  CORE_PEER_LOCALMSPID="$msp_id" \
  CORE_PEER_TLS_ROOTCERT_FILE="$tls_ca" \
  CORE_PEER_MSPCONFIGPATH="$admin_msp" \
  CORE_PEER_ADDRESS="$peer_addr" \
  peer channel join -b "$FABRIC_DIR/channel-artifacts/${CHANNEL_NAME}.block"
  log "  Peer $peer_addr joined channel."
}

join_peer "FSVLabMSP" "localhost:7051" \
  "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp"

join_peer "BorrowerOrgMSP" "localhost:9051" \
  "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/tlsca/tlsca.borrower.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/users/Admin@borrower.fsvlab.local/msp"

join_peer "LenderOrgMSP" "localhost:11051" \
  "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/tlsca/tlsca.lender.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/users/Admin@lender.fsvlab.local/msp"

# ---------------------------------------------------------------------------
# Step 8 — Package chaincode
# ---------------------------------------------------------------------------
log "Step 8: Building and packaging Go chaincode…"

CHAINCODE_DIR="$ROOT_DIR/chaincode"
cd "$CHAINCODE_DIR"

# Tidy Go modules
go mod tidy
log "  Go modules tidied."

# Package chaincode
CORE_PEER_TLS_ENABLED=true \
CORE_PEER_LOCALMSPID=FSVLabMSP \
CORE_PEER_MSPCONFIGPATH="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp" \
peer lifecycle chaincode package "$FABRIC_DIR/${CHAINCODE_NAME}.tar.gz" \
  --path "$CHAINCODE_DIR" \
  --lang golang \
  --label "${CHAINCODE_NAME}_${CHAINCODE_VERSION}"

log "  Chaincode packaged: ${CHAINCODE_NAME}.tar.gz"

# ---------------------------------------------------------------------------
# Step 9 — Install chaincode on all peers
# ---------------------------------------------------------------------------
log "Step 9: Installing chaincode on all peers…"

install_chaincode() {
  local msp_id=$1 peer_addr=$2 tls_ca=$3 admin_msp=$4
  CORE_PEER_TLS_ENABLED=true \
  CORE_PEER_LOCALMSPID="$msp_id" \
  CORE_PEER_TLS_ROOTCERT_FILE="$tls_ca" \
  CORE_PEER_MSPCONFIGPATH="$admin_msp" \
  CORE_PEER_ADDRESS="$peer_addr" \
  peer lifecycle chaincode install "$FABRIC_DIR/${CHAINCODE_NAME}.tar.gz"
  log "  Chaincode installed on $peer_addr"
}

install_chaincode "FSVLabMSP" "localhost:7051" \
  "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp"

install_chaincode "BorrowerOrgMSP" "localhost:9051" \
  "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/tlsca/tlsca.borrower.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/users/Admin@borrower.fsvlab.local/msp"

install_chaincode "LenderOrgMSP" "localhost:11051" \
  "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/tlsca/tlsca.lender.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/users/Admin@lender.fsvlab.local/msp"

# Get package ID
PACKAGE_ID=$(CORE_PEER_TLS_ENABLED=true \
  CORE_PEER_LOCALMSPID=FSVLabMSP \
  CORE_PEER_TLS_ROOTCERT_FILE="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" \
  CORE_PEER_MSPCONFIGPATH="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp" \
  CORE_PEER_ADDRESS=localhost:7051 \
  peer lifecycle chaincode queryinstalled 2>/dev/null | grep "${CHAINCODE_NAME}_${CHAINCODE_VERSION}" | awk '{print $3}' | tr -d ',')

log "  Package ID: $PACKAGE_ID"

# ---------------------------------------------------------------------------
# Step 10 — Approve and commit chaincode
# ---------------------------------------------------------------------------
log "Step 10: Approving chaincode for all orgs…"

approve_chaincode() {
  local msp_id=$1 peer_addr=$2 tls_ca=$3 admin_msp=$4
  CORE_PEER_TLS_ENABLED=true \
  CORE_PEER_LOCALMSPID="$msp_id" \
  CORE_PEER_TLS_ROOTCERT_FILE="$tls_ca" \
  CORE_PEER_MSPCONFIGPATH="$admin_msp" \
  CORE_PEER_ADDRESS="$peer_addr" \
  peer lifecycle chaincode approveformyorg \
    -o localhost:7050 \
    --ordererTLSHostnameOverride orderer.fsvlab.local \
    --channelID "$CHANNEL_NAME" \
    --name "$CHAINCODE_NAME" \
    --version "$CHAINCODE_VERSION" \
    --package-id "$PACKAGE_ID" \
    --sequence "$CHAINCODE_SEQUENCE" \
    --tls --cafile "$ORDERER_TLS_CA"
  log "  Approved by $msp_id"
}

approve_chaincode "FSVLabMSP" "localhost:7051" \
  "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp"

approve_chaincode "BorrowerOrgMSP" "localhost:9051" \
  "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/tlsca/tlsca.borrower.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/users/Admin@borrower.fsvlab.local/msp"

approve_chaincode "LenderOrgMSP" "localhost:11051" \
  "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/tlsca/tlsca.lender.fsvlab.local-cert.pem" \
  "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/users/Admin@lender.fsvlab.local/msp"

log "Committing chaincode definition…"

CORE_PEER_TLS_ENABLED=true \
CORE_PEER_LOCALMSPID=FSVLabMSP \
CORE_PEER_TLS_ROOTCERT_FILE="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" \
CORE_PEER_MSPCONFIGPATH="$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp" \
CORE_PEER_ADDRESS=localhost:7051 \
peer lifecycle chaincode commit \
  -o localhost:7050 \
  --ordererTLSHostnameOverride orderer.fsvlab.local \
  --channelID "$CHANNEL_NAME" \
  --name "$CHAINCODE_NAME" \
  --version "$CHAINCODE_VERSION" \
  --sequence "$CHAINCODE_SEQUENCE" \
  --tls --cafile "$ORDERER_TLS_CA" \
  --peerAddresses localhost:7051 \
  --tlsRootCertFiles "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" \
  --peerAddresses localhost:9051 \
  --tlsRootCertFiles "$CRYPTO_DIR/peerOrganizations/borrower.fsvlab.local/tlsca/tlsca.borrower.fsvlab.local-cert.pem" \
  --peerAddresses localhost:11051 \
  --tlsRootCertFiles "$CRYPTO_DIR/peerOrganizations/lender.fsvlab.local/tlsca/tlsca.lender.fsvlab.local-cert.pem"

log "  Chaincode '${CHAINCODE_NAME}' v${CHAINCODE_VERSION} committed to channel."

# ---------------------------------------------------------------------------
# Step 11 — Write connection profile for Node.js backend
# ---------------------------------------------------------------------------
log "Step 11: Writing connection profile for backend…"

CONN_PROFILE="$FABRIC_DIR/connection-profile.json"

FSVLAB_TLS_CERT=$(cat "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/tlsca/tlsca.fsvlab.fsvlab.local-cert.pem" | base64 -w 0)
ORDERER_TLS_CERT=$(cat "$CRYPTO_DIR/ordererOrganizations/fsvlab.local/tlsca/tlsca.fsvlab.local-cert.pem" | base64 -w 0)
ADMIN_CERT=$(cat "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp/signcerts/"*.pem | base64 -w 0)
ADMIN_KEY=$(cat "$CRYPTO_DIR/peerOrganizations/fsvlab.fsvlab.local/users/Admin@fsvlab.fsvlab.local/msp/keystore/"* | base64 -w 0)

cat > "$CONN_PROFILE" << JSONEOF
{
  "channel": "${CHANNEL_NAME}",
  "chaincode": "${CHAINCODE_NAME}",
  "mspId": "FSVLabMSP",
  "peer": {
    "endpoint": "localhost:7051",
    "tlsCertBase64": "${FSVLAB_TLS_CERT}"
  },
  "orderer": {
    "endpoint": "localhost:7050",
    "tlsCertBase64": "${ORDERER_TLS_CERT}"
  },
  "identity": {
    "certBase64": "${ADMIN_CERT}",
    "keyBase64": "${ADMIN_KEY}"
  }
}
JSONEOF

log "  Connection profile written to: $CONN_PROFILE"

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
echo ""
log "======================================================"
log " FSV Lab Fabric Network is UP and chaincode deployed!"
log "======================================================"
echo ""
echo "  Channel:    ${CHANNEL_NAME}"
echo "  Chaincode:  ${CHAINCODE_NAME} v${CHAINCODE_VERSION}"
echo "  Peers:      localhost:7051 (FSVLab)"
echo "              localhost:9051 (BorrowerOrg)"
echo "              localhost:11051 (LenderOrg)"
echo ""
echo "  To connect the backend:"
echo "    cd backend"
echo "    npm install @hyperledger/fabric-gateway @grpc/grpc-js"
echo "    LEDGER=fabric npm run dev"
echo ""
echo "  To tear down:"
echo "    cd fabric && docker compose -f docker-compose-fabric.yaml down --volumes"
echo ""
