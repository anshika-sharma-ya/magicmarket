import type { NextConfig } from 'next';

// transformers.js loads onnxruntime-node at run time. Keep it out of the bundle and ship only the
// Linux x64 CPU library: the GPU providers and other platforms would push functions past the size limit.
const config: NextConfig = {
  serverExternalPackages: ['@huggingface/transformers', 'onnxruntime-node'],
  // The tracer misses onnxruntime-node (loaded by a require inside transformers.js), so list what it needs.
  outputFileTracingIncludes: {
    '*': [
      'node_modules/onnxruntime-node/package.json',
      'node_modules/onnxruntime-node/dist/**',
      'node_modules/onnxruntime-node/bin/napi-v6/linux/x64/libonnxruntime.so.1',
      'node_modules/onnxruntime-node/bin/napi-v6/linux/x64/libonnxruntime_providers_shared.so',
      'node_modules/onnxruntime-node/bin/napi-v6/linux/x64/onnxruntime_binding.node',
      'node_modules/onnxruntime-common/**',
    ],
  },
  outputFileTracingExcludes: {
    '*': [
      'node_modules/onnxruntime-node/bin/napi-v*/darwin/**',
      'node_modules/onnxruntime-node/bin/napi-v*/win32/**',
      'node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**',
      'node_modules/onnxruntime-node/bin/napi-v*/linux/x64/libonnxruntime_providers_cuda.so',
      'node_modules/onnxruntime-node/bin/napi-v*/linux/x64/libonnxruntime_providers_tensorrt.so',
      'node_modules/onnxruntime-web/**',
    ],
  },
};

export default config;
