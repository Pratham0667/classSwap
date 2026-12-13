import { useEffect, useState } from "react";

export function useApi(requestFn, dependencies = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    requestFn()
      .then((result) => { if (active) setData(result); })
      .catch((err) => { if (active) setError(err.message || "Request failed."); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
    // Caller controls dependencies; requestFn should be stable when possible.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  return { data, loading, error, setData };
}
