import "./globals.css";
export const metadata = { title: "Pulau Pixel", description: "Pulau pixel-art isometrik yang bisa dijelajahi dan dihias" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
