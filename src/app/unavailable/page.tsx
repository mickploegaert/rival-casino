export const metadata = { title: 'Not available' };

export default function Unavailable() {
  return (
    <div className="wrap" style={{ paddingBlock: 80, maxWidth: 640 }}>
      <h1>Not available in your region</h1>
      <p className="mut">RIVAL is not offered where you are. If you think this is wrong, it may be your network or VPN.</p>
    </div>
  );
}
