# Local MagicBlock stack: Solana validator, private rollup with query filtering, and VRF oracle.
FROM insider-dev
RUN curl -fsSL https://deb.nodesource.com/setup_24.x | bash - && apt-get install -y nodejs
RUN npm install -g @magicblock-labs/ephemeral-validator@1.1.1
# The npm package bundles older programs than the ones live on devnet; use the live ones.
RUN cd "$(npm root -g)/@magicblock-labs/ephemeral-validator/bin/local-dumps" && for id in \
    DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz; \
    do solana program dump "$id" "$id.so" -u devnet; done
