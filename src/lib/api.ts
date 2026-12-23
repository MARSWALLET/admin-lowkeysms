import CryptoJS from 'crypto-js';

const normalizeBaseUrl = (url: string) =>
    url.trim().replace(/\/+$/, '').replace(/\/api$/i, '');

export const getApiUrl = () => {
    if (typeof window !== 'undefined') {
        const storedUrl = localStorage.getItem('backend_url');
        if (storedUrl) return normalizeBaseUrl(storedUrl);
    }
    return normalizeBaseUrl(process.env.NEXT_PUBLIC_API_URL || "https://api.lowkeysms.com");
};

// Kept for backwards compatibility if needed, but getApiUrl() should be preferred
export const API_URL = getApiUrl();

export const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };
};

const ENCRYPTION_ENABLED = process.env.NEXT_PUBLIC_ENABLE_ENCRYPTION === 'true';
const ENCRYPTION_KEY = process.env.NEXT_PUBLIC_API_ENCRYPTION_KEY || '';

const encryptPayload = (body: any) => {
    if (!ENCRYPTION_ENABLED || !ENCRYPTION_KEY || !body) return JSON.stringify(body);
    try {
        const jsonString = JSON.stringify(body);
        const encryptedPayload = CryptoJS.AES.encrypt(jsonString, ENCRYPTION_KEY).toString();
        return JSON.stringify({ payload: encryptedPayload });
    } catch (e) {
        console.error('Encryption failed', e);
        return JSON.stringify(body);
    }
};

const decryptResponse = async (res: Response) => {
    const data = await res.json();
    if (ENCRYPTION_ENABLED && ENCRYPTION_KEY && data?.payload && typeof data.payload === 'string') {
        try {
            const bytes = CryptoJS.AES.decrypt(data.payload, ENCRYPTION_KEY);
            const decryptedString = bytes.toString(CryptoJS.enc.Utf8);
            if (decryptedString) {
                return JSON.parse(decryptedString);
            }
        } catch (e) {
            console.error('Decryption failed', e);
        }
    }
    return data;
};

export const fetcher = async (url: string) => {
    const res = await fetch(`${getApiUrl()}${url}`, {
        headers: getHeaders(),
    });

    if (!res.ok) {
        // Never log out the admin if an external whitelabel proxy endpoint returns 401
        if (res.status === 401 && !url.startsWith('/api/admin/whitelabel/')) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('adminToken');
                window.location.href = '/';
            }
        }
        throw new Error('API Error');
    }
    return decryptResponse(res);
};

export const api = {
    get: fetcher,
    post: async (url: string, body: any) => {
        const res = await fetch(`${getApiUrl()}${url}`, {
            method: 'POST',
            headers: getHeaders(),
            body: encryptPayload(body),
        });
        const data = await decryptResponse(res);
        if (!res.ok) throw new Error(data.message || 'API Error');
        return data;
    },
    put: async (url: string, body: any) => {
        const res = await fetch(`${getApiUrl()}${url}`, {
            method: 'PUT',
            headers: getHeaders(),
            body: encryptPayload(body),
        });
        const data = await decryptResponse(res);
        if (!res.ok) throw new Error(data.message || 'API Error');
        return data;
    },
    delete: async (url: string, body?: any) => {
        const res = await fetch(`${getApiUrl()}${url}`, {
            method: 'DELETE',
            headers: getHeaders(),
            ...(body !== undefined ? { body: encryptPayload(body) } : {}),
        });
        const data = await decryptResponse(res);
        if (!res.ok) throw new Error(data.message || 'API Error');
        return data;
    },
    patch: async (url: string, body: any) => {
        const res = await fetch(`${getApiUrl()}${url}`, {
            method: 'PATCH',
            headers: getHeaders(),
            body: encryptPayload(body),
        });
        const data = await decryptResponse(res);
        if (!res.ok) throw new Error(data.message || 'API Error');
        return data;
    },
    upload: async (url: string, formData: FormData) => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
        const res = await fetch(`${getApiUrl()}${url}`, {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData,
        });
        const data = await decryptResponse(res);
        if (!res.ok) throw new Error(data.message || 'Upload failed');
        return data;
    }
};
