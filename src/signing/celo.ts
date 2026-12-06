// Celo transactions that pay their gas in the coin they move (CIP-64): USDC, USDT or a country's
// coin, so a Celo wallet never needs CELO. The plan names the fee coin, the gas limit and its prices;
// the wallet signs the transaction's hash and the app broadcasts it to Celo.
import { keccak256, parseSignature, type Hex } from 'viem';
import { serializeTransaction as serializeCelo } from 'viem/celo';

import type { UnsignedTx } from '@/api/contract';
import { evmChains, evmClient } from '@/signing/chains';

type CeloTx = Extract<UnsignedTx, { chainId: number }>;

export function isFeeCurrencyTx(tx: UnsignedTx): tx is CeloTx & { feeCurrency: `0x${string}` } {
  return 'chainId' in tx && tx.chain === 'celo' && !!tx.feeCurrency;
}

// Signs with `signHash` (the wallet's raw secp256k1 signature over a 32-byte hash) and sends.
export async function sendFeeCurrencyTx(
  tx: CeloTx & { feeCurrency: `0x${string}` },
  from: `0x${string}`,
  signHash: (hash: Hex) => Promise<Hex>,
): Promise<string> {
  if (tx.chainId !== evmChains.celo.id) throw new Error('Not a Celo transaction');
  if (!tx.gas || !tx.maxFeePerGas || !tx.maxPriorityFeePerGas) throw new Error('This Celo plan is incomplete');
  const client = evmClient(evmChains.celo);
  const nonce = await client.getTransactionCount({ address: from, blockTag: 'pending' });
  const unsigned = {
    type: 'cip64' as const,
    chainId: tx.chainId,
    nonce,
    to: tx.to,
    data: tx.data ?? '0x',
    value: BigInt(tx.value ?? '0'),
    gas: BigInt(tx.gas),
    maxFeePerGas: BigInt(tx.maxFeePerGas),
    maxPriorityFeePerGas: BigInt(tx.maxPriorityFeePerGas),
    feeCurrency: tx.feeCurrency,
  };
  const signature = parseSignature(await signHash(keccak256(serializeCelo(unsigned))));
  const raw = serializeCelo(unsigned, signature);
  return client.sendRawTransaction({ serializedTransaction: raw });
}
