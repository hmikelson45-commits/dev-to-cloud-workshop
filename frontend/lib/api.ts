const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export class ApiError extends Error {
    constructor(public status: number, message: string) {
        super(message);
        this.name = "ApiError";
    }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const isFormData = options.body instanceof FormData;

    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...(isFormData ? {} : { "Content-Type": "application/json" }),
            ...options.headers,
        },
        credentials: "include",
    });

    if (!response.ok) {
        const responseText = await response.text();
        let message = `API request failed: ${response.status}`;

        try {
            const data = JSON.parse(responseText);
            message = typeof data.detail === "string"
                ? data.detail
                : JSON.stringify(data.detail ?? data);
        } catch {
            if (responseText) message = responseText;
        }

        throw new ApiError(response.status, message);
    }

    if (response.status === 204) return undefined as T;
    return response.json();
}
