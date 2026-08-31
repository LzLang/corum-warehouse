// public/js/api.js
// This module provides a simple API client for interacting with the backend server's RESTful API endpoints.
// It defines a set of functions that make HTTP requests to the server and handle responses, including error handling.
// The API client is implemented as an immediately-invoked function expression (IIFE) that returns an object with methods for various API operations.
// The API client uses the Fetch API to make requests and returns promises that resolve to the parsed JSON response or throw an error if the request fails.
// The API client is designed to be used in a browser environment and assumes that the server is hosted on the same origin as the client.
// The API client provides methods for searching complexes and proteins, retrieving specific complex or protein details, and fetching various statistics related to complexes and proteins.

const API = (() => {
  // Helper function to make a GET request to the specified path with optional query parameters
  async function request(path, params = {}) {
    const url = new URL(path, window.location.origin);
    // Append query parameters to the URL if provided
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    });
    const res = await fetch(url);
    const body = await res.json().catch(() => ({}));
    // If the response is not OK, throw an error with the appropriate message
    if (!res.ok) throw new Error(body.detail || body.error || `HTTP ${res.status}`);
    return body;
  }

  // Expose methods for searching complexes and retrieving a specific complex by ID
  return {
    searchComplexes: (params) => request("/api/complexes", params),
    searchProteins: (params) => request("/api/proteins", params),
    getComplex: (id) => request(`/api/complexes/${id}`),
    getProtein: (uniprotId) => request(`/api/proteins/${uniprotId}`),
    subunitDistribution: () => request("/api/stats/subunit-distribution"),
    topReusedProteins: (limit) => request("/api/stats/top-reused-proteins", { limit }),
    organismDistribution: () => request("/api/stats/organism-distribution"),
    goTermFrequency: (limit) => request("/api/stats/go-term-frequency", { limit }),
    funcatTermFrequency: (limit) => request("/api/stats/funcat-term-frequency", { limit }),
  };
})();
