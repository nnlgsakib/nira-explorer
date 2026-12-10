package main

import (
	"github.com/nnlgsakib/nira-explorer/faucet/cmd"
)

//go:generate npm run build
func main() {
	cmd.Execute()
}
