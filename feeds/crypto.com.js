const { GetAvgPrice, fetchWithTimeout } = require("../functions");

module.exports = {
  getPrices: async function (coins) {
    // Filter only coins that have a cryptocom mapping
    const tickers_to_process = Object.keys(coins).filter(
      (ticker) => coins[ticker].cryptocom
    );

    // Map instrument_name back to local ticker
    const tickers_prepared = tickers_to_process.reduce((object, ticker) => {
      object[coins[ticker].cryptocom] = ticker;
      return object;
    }, {});

    return Promise.all(
      tickers_to_process.map((ticker) =>
        fetchWithTimeout(
          `https://api.crypto.com/exchange/v1/public/get-tickers?instrument_name=${coins[ticker].cryptocom}`
        )
      )
    )
      .then((responses) => Promise.all(responses.map((res) => res.json())))
      .then((values) => {
        return values.reduce((object, price) => {
          if (!object) object = {};

          const data = price?.result?.data?.[0];
          if (!data) return object;

          // Validate timestamp (within last 10 seconds)
          if (data.t >= Date.now() - 10000) {
            const ticker = data.i;
            // https://exchange-docs.crypto.com/exchange/v1/rest-api#public-get-tickers
            object[tickers_prepared[ticker]] = GetAvgPrice(
              data.b,
              data.k,
              data.a
            );
          }

          return object;
        }, {});
      })
      .catch((error) => {
        console.error("Crypto.com API error:", error);
      });
  },
};
