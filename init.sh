#!/usr/bin/env bash
set -euo pipefail

echo "==> [1/2] Running automated sync & billing verification (npm test)..."
npm test

echo "==> [2/2] Running TypeScript check & Vite production build (npm run build)..."
npm run build

echo "==> Verification PASSED."
