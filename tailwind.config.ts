// Bridgestone AI — TailwindConfig
import type { Config } from "tailwindcss";

const config: Config = {
	content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
	theme: {
		extend: {
			fontFamily: {
				sans: ["Inter", "Helvetica Neue", "Arial", "sans-serif"],
			},
			colors: {
				brand: {
					red: "#E31837",
					"red-dark": "#B8122B",
					black: "#1A1A1A",
					"gray-dark": "#2D2D2D",
					"gray-mid": "#6B6B6B",
					"bg-light": "#F4F4F4",
					"red-tint": "#FFF0F2",
					border: "#E8E8E8",
					white: "#FFFFFF",
				},
			},
			borderRadius: {
				card: "12px",
				btn: "8px",
				chip: "20px",
				input: "10px",
			},
			boxShadow: {
				card: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
				"brand-hover": "0 4px 20px rgba(227,24,55,0.10)",
			},
			keyframes: {
				pulseDot: {
					"0%, 100%": { opacity: "0.4" },
					"50%": { opacity: "1" },
				},
				typingBounce: {
					"0%, 80%, 100%": { transform: "translateY(0)" },
					"40%": { transform: "translateY(-6px)" },
				},
				messageIn: {
					from: { opacity: "0", transform: "translateY(10px)" },
					to: { opacity: "1", transform: "translateY(0)" },
				},
			},
			animation: {
				pulseDot: "pulseDot 1.2s infinite",
				typingBounce: "typingBounce 1.2s infinite",
				messageIn: "messageIn 250ms ease-out",
			},
		},
	},
	plugins: [],
};

export default config;
