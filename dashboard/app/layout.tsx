export const metadata = { title: 'ClipForge Dashboard' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: 'Inter, system-ui, Arial', background: '#0b0b0c', color: '#e7e7ea' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: 24 }}>
          <h1 style={{ fontSize: 24, marginBottom: 16 }}>ClipForge - Progress</h1>
          {children}
        </div>
      </body>
    </html>
  );
}