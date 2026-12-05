import { useCallback, useEffect, useState } from 'react';

export async function api(path, method = 'GET', body, signal) {
  const response = await fetch('/api' + path, {
    method, signal, credentials: 'same-origin', cache: 'no-store',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (response.status === 204) return null;
  let result;
  try { result = await response.json(); } catch { throw new Error('LINKR could not reach the API. Try again shortly.'); }
  if (!response.ok) throw Object.assign(new Error(result.error || 'Something went wrong.'), { status: response.status });
  return result;
}

export function useResource(path, polling = 0) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ key: null, data: null, error: null });
  const reload = useCallback(() => setRevision(value => value + 1), []);
  const update = useCallback(data => setState({ key: path, data, error: null }), [path]);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    let inFlight = false;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      try { setState({ key: path, data: await api(path, 'GET', undefined, controller.signal), error: null }); }
      catch (error) {
        if (!controller.signal.aborted) setState(previous => ({ key: path, data: previous.key === path ? previous.data : null, error }));
      }
      finally { inFlight = false; }
    }
    load();
    const interval = polling ? setInterval(() => {
      if (!document.hidden) load();
    }, polling) : null;
    const onVisible = () => { if (polling && !document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { controller.abort(); clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, [path, polling, revision]);
  return { data: path === state.key ? state.data : null, error: path === state.key ? state.error : null, loading: Boolean(path && state.key !== path), reload, update };
}

export function useAction(onSuccess) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  async function run(work, message = '') {
    setError(null); setSuccess(''); setPending(true);
    try { await work(); await onSuccess?.(); setSuccess(message); return true; }
    catch (error) { setError(error); return false; }
    finally { setPending(false); }
  }
  return { run, pending, error, success };
}
