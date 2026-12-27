// Klient API Maczfitu. Wyłącznie odczyt: w tym pliku nie ma innych metod niż GET.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const BASE_URL = 'https://maczfit.pl/api/web/v1';

  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
    }
  }

  function createApi(fetchFn) {
    const doFetch = fetchFn || ((url, options) => root.fetch(url, options));

    async function get(path) {
      let response;
      try {
        response = await doFetch(BASE_URL + path, {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
      } catch (error) {
        throw new ApiError('Brak połączenia z Maczfit', 0);
      }
      if (!response.ok) throw new ApiError(`Maczfit odpowiedział kodem ${response.status}`, response.status);
      try {
        return await response.json();
      } catch (error) {
        throw new ApiError('Odpowiedź Maczfit nie jest w formacie JSON', response.status);
      }
    }

    async function getById(prefix, id, suffix) {
      if (!/^\d+$/.test(String(id))) throw new ApiError('Nieprawidłowy identyfikator', 0);
      return get(`${prefix}${id}${suffix}`);
    }

    return {
      getActiveOrders: () => get('/orders/active'),
      getOrder: (orderId) => getById('/orders/', orderId, ''),
      getMenus: (deliveryId) => getById('/orders/deliveries/', deliveryId, '/menus'),
    };
  }

  MM.ApiError = ApiError;
  MM.createApi = createApi;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
