import React, { useState } from 'react';
import { apiFetch, authRequest } from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';

interface DeviceSummary { id: string; label: string; createdAt: number; lastSeen: number; method: string; revoked: boolean; pendingFirebaseRevoke: boolean }
interface DeviceList { devices: DeviceSummary[]; home: { ipv4?: string; ipv6?: string; ipv6Subnet?: string | null; paused: boolean }; currentIp: string }
export function DeviceAccessPanel() {
  const { logout } = useAuth();
  const [data, setData] = useState<DeviceList | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [trustIpv6Subnet, setTrustIpv6Subnet] = useState(false);
  const load = async () => {
    const response = await apiFetch('/api/admin/devices'); const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Owner verification is required.');
    setData(result);
    setTrustIpv6Subnet(Boolean(result.home.ipv6Subnet));
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setMessage('');
    try { await action(); } catch (error) { setMessage(error instanceof Error ? error.message : 'Please retry.'); }
    finally { setBusy(false); }
  };
  const verify = () => run(async () => {
    const result = await authRequest<{ url: string }>('/auth/owner/start', { remember: true });
    location.assign(result.url);
  });
  const revoke = (id: string) => run(async () => {
    if (!window.confirm(id === 'all' ? 'Revoke every family device? You may need to sign in again.' : 'Revoke this device?')) return;
    const result = await authRequest<{ results: Array<{ firebase: string }> }>('/api/admin/devices/revoke', { id });
    await load();
    setMessage(result.results.some(r => r.firebase === 'pending') ? 'Website access blocked. Firebase revocation is pending; retry the marked devices.' : 'Device access revoked. Existing database tokens can work until expiry, for about one hour.');
  });
  const button = 'rounded-xl border border-theme-border px-4 py-3 disabled:opacity-50';
  return <section className="space-y-4 rounded-2xl border border-theme-border p-5">
    <h2 className="text-xl font-bold">Device access</h2>
    <p className="text-sm text-theme-muted">Family devices stay signed in. Only the owner can manage access, after email verification.</p>
    <div className="flex flex-wrap gap-3">
      <button className={button} disabled={busy} onClick={() => void verify()}>Verify owner email</button>
      <button className={button} disabled={busy} onClick={() => void run(load)}>Show trusted devices</button>
      <button className={button} disabled={busy} onClick={() => void run(logout)}>Forget this device</button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {data && <>
      <div className="space-y-3 rounded-xl bg-theme-surface p-4">
        <p>Current connection: <strong>{data.currentIp}</strong></p>
        <p className="text-sm">Trusted home: {[data.home.ipv4, data.home.ipv6Subnet || data.home.ipv6].filter(Boolean).join(' / ') || 'Not set'}</p>
        {data.currentIp.includes(':') && <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="text-base mt-1" checked={trustIpv6Subnet} disabled={busy} onChange={e => setTrustIpv6Subnet(e.target.checked)}/>Trust other devices on this home IPv6 network (one /64 Wi-Fi subnet). Enable only on your home connection.</label>}
        <button className={button} disabled={busy} onClick={() => void run(async () => {
          await authRequest('/api/admin/home-network/current', data.currentIp.includes(':') ? { trustIpv6Subnet } : {}); await load(); setMessage('This connection is saved as home. No deployment needed.');
        })}>Set Current IP as Trusted Home Network</button>
        <label className="flex items-center gap-3"><input type="checkbox" className="text-base" checked={data.home.paused} disabled={busy} onChange={e => {
          const paused = e.target.checked;
          const previous = data;
          setData({ ...data, home: { ...data.home, paused } });
          void run(async () => {
            try { await authRequest('/api/admin/home-network/pause', { paused }); await load(); }
            catch (error) { setData(previous); throw error; }
          });
        }}/>Pause automatic home enrollment</label>
        <p className="text-sm text-theme-muted">Anyone sharing the trusted home connection can enroll. Existing devices keep access when the home address changes.</p>
      </div>
      <ul className="space-y-3">
        {data.devices.map(device => <li key={device.id} className="rounded-xl border border-theme-border p-4 space-y-2">
          <label className="block text-sm">Device name<input className="block w-full text-base p-2 rounded-lg bg-theme-base border border-theme-border" defaultValue={device.label} maxLength={80} disabled={busy} onBlur={e => {
            const label = e.target.value.trim(); if (label && label !== device.label) void run(async () => { await authRequest('/api/admin/devices/label', { id: device.id, label }); await load(); });
          }}/></label>
          <p className="text-sm text-theme-muted">{device.method === 'home' ? 'Trusted at home' : 'Email verified'} · Last used {new Date(device.lastSeen).toLocaleString()} · {device.pendingFirebaseRevoke ? 'Firebase revocation pending' : device.revoked ? 'Revoked' : 'Active'}</p>
          {(!device.revoked || device.pendingFirebaseRevoke) && <button className={button} disabled={busy} onClick={() => void revoke(device.id)}>{device.pendingFirebaseRevoke ? 'Retry revocation' : 'Revoke device'}</button>}
        </li>)}
      </ul>
      <button className={button} disabled={busy} onClick={() => void revoke('all')}>Revoke all devices</button>
      <p className="text-sm text-theme-muted">A revoked browser can enroll again at home while automatic home enrollment is enabled.</p>
    </>}
  </section>;
}
