import './globals.css';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Navbar';
import { AuthProvider } from './context/AuthContext';

export const metadata = {
  title: 'Seazon Studio - Minecraft Plugin Marketplace',
  description: 'Discover and download amazing Minecraft plugins'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <AuthProvider>
          <Navbar />
          <main>{children}</main>
          <Toaster 
            position="bottom-right"
            toastOptions={{
              style: {
                background: '#12121a',
                color: '#f1f5f9',
                border: '1px solid #1e1e2e',
                borderRadius: '12px'
              },
              success: { iconTheme: { primary: '#a855f7', secondary: '#fff' } },
              error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } }
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
