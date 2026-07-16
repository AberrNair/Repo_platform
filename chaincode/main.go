// Command repo-chaincode is the Hyperledger Fabric chaincode entrypoint for the
// FSV Lab corporate bond tri-party repo platform. It registers the RepoContract
// (defined in package repo) and starts the contract API chaincode server.
package main

import (
	"log"

	"github.com/fsvlab/repo-chaincode/repo"
	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

func main() {
	chaincode, err := contractapi.NewChaincode(&repo.RepoContract{})
	if err != nil {
		log.Panicf("error creating FSV Lab repo chaincode: %v", err)
	}

	if err := chaincode.Start(); err != nil {
		log.Panicf("error starting FSV Lab repo chaincode: %v", err)
	}
}
