import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  /* 显式关闭生产环境的源码映射，确保 sw.js 是干净的 */
  productionBrowserSourceMaps: false,
  // 在 Next.js 16 中，如果存在 webpack 配置，需要显式声明 turbopack 以避免冲突
  turbopack: {},
  // 确保在 Vercel 等环境构建时，Serwist 依赖的 Webpack 逻辑能正常执行
  webpack: (config, { isServer }) => {
    return config;
  },
};

export default withSerwist(nextConfig);
