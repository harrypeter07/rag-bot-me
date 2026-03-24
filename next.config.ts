import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	turbopack: {
		root: __dirname,
	},
	// Keep pdf.js on disk so API + worker stay the same version (bundling can mix 5.4 vs 5.5).
	serverExternalPackages: ["pdf-parse", "pdfjs-dist"],
};

export default nextConfig;
