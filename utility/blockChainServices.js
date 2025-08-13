/**
 * blockchainApiHelpers.js
 *
 * Reusable JavaScript functions to interact with the PlayZap "kingprawn" APIs:
 *  - getBalance()         -> /api/getBalance
 *  - callEscrow()         -> /api/escrowPZP (used for TransferNative and SpinRewardClaimed)
 *  - orchestrateSpinRewardClaimed() -> High-level flow: check balance -> optionally TransferNative -> SpinRewardClaimed
 *
 * Usage:
 *  const { orchestrateSpinRewardClaimed } = require('./blockchainApiHelpers')
 *  await orchestrateSpinRewardClaimed({ ...options })
 *
 * Notes:
 *  - This file uses axios. Install with: npm i axios
 *  - Keep API keys and sensitive values in environment variables (.env file + dotenv)
 */

import axios from 'axios'

const DEFAULT_API_BASE = 'https://kingprawn.playzap.games'

function sleep(ms) {
  return new Promise((res) => setTimeout(res, ms))
}

/**
 * Call /api/getBalance
 */
async function getBalance({ apiBaseUrl = DEFAULT_API_BASE, walletAddress, symbol, refresh = true }) {
  const url = `${apiBaseUrl}/api/getBalance`

  const headers = {
    key: process.env.BALANCE_KEY, // from env
    walletaddress: walletAddress,
    symbol,
    refresh: String(refresh),
  }

  const resp = await axios.post(url, {}, { headers, timeout: 10_000 })
  return resp.data
}

/**
 * Generic call to /api/escrowPZP
 */
async function callEscrow({ apiBaseUrl = DEFAULT_API_BASE, papi, symbol, functionName, body = {} }) {
  const url = `${apiBaseUrl}/api/escrowPZP`

  const headers = {
    key: process.env.ESCROW_KEY, // from env
    symbol,
    'Content-Type': 'application/json',
  }
  if (papi) headers.papi = papi

  const payload = {
    FunctionName: functionName,
    ...body,
  }

  const resp = await axios.post(url, payload, { headers, timeout: 20_000 })
  return resp.data
}

/**
 * Orchestration helper for the sequence:
 * 1) getBalance
 * 2) if nativeBalance <= threshold -> TransferNative
 * 3) SpinRewardClaimed
 */
async function orchestrateSpinRewardClaimed({
  walletAddress,
  symbol,
  mainPapi,
  apiBaseUrl = DEFAULT_API_BASE,
  threshold = 0.0001,
  transferAmount = 0.0004,
  sleepAfterTransferMs = 3000,
}) {
  const balanceResp = await getBalance({ apiBaseUrl, walletAddress, symbol })
  const currentNativeBalance = balanceResp?.data?.nativeBalance ?? 0

  let transferPerformed = false
  let transferResponse
  let mainResponse

  if (currentNativeBalance <= threshold) {
    transferPerformed = true
    transferResponse = await callEscrow({
      apiBaseUrl,
      papi: '',
      symbol,
      functionName: 'TransferNative',
      body: {
        Amount: transferAmount,
        RecieverAddress: walletAddress,
      },
    })

    if (!transferResponse?.success) {
      throw new Error(`TransferNative failed: ${JSON.stringify(transferResponse)}`)
    }

    await sleep(sleepAfterTransferMs)
  }

  mainResponse = await callEscrow({
    apiBaseUrl,
    papi: mainPapi,
    symbol,
    functionName: 'SpinRewardClaimed',
  })

  return {
    currentNativeBalance,
    transferPerformed,
    transferResponse,
    mainResponse,
  }
}

module.exports = {
  getBalance,
  callEscrow,
  orchestrateSpinRewardClaimed,
}
