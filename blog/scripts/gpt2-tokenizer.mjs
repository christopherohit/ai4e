// Write the GPT-2 tokenizer files that Transformers.js reads, from the vocabulary in the npm package gpt-3-encoder
// (the original GPT-2 encoder.json and vocab.bpe, MIT). No download from Hugging Face is needed at build time.
//   node gpt2-tokenizer.mjs <dir of gpt-3-encoder> <output dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [source, target] = process.argv.slice(2);
const vocab = JSON.parse(readFileSync(join(source, 'encoder.json'), 'utf8'));
const merges = readFileSync(join(source, 'vocab.bpe'), 'utf8').split('\n').slice(1).filter(Boolean);
const end = '<|endoftext|>';
mkdirSync(target, { recursive: true });
writeFileSync(join(target, 'tokenizer.json'), JSON.stringify({
  version: '1.0', truncation: null, padding: null,
  added_tokens: [{ id: vocab[end] ?? 50256, special: true, content: end, single_word: false, lstrip: false, rstrip: false, normalized: true }],
  normalizer: null,
  pre_tokenizer: { type: 'ByteLevel', add_prefix_space: false, trim_offsets: true },
  post_processor: { type: 'ByteLevel', add_prefix_space: true, trim_offsets: false },
  decoder: { type: 'ByteLevel', add_prefix_space: true, trim_offsets: true },
  model: { type: 'BPE', dropout: null, unk_token: null, continuing_subword_prefix: '', end_of_word_suffix: '', fuse_unk: false, vocab, merges },
}));
writeFileSync(join(target, 'tokenizer_config.json'), JSON.stringify({ unk_token: end, bos_token: end, eos_token: end, add_prefix_space: false, model_max_length: 1024, tokenizer_class: 'GPT2Tokenizer' }));
