FROM rust:1.95-trixie
RUN apt-get update && apt-get install -y --no-install-recommends pkg-config libssl-dev libudev-dev bzip2 curl ca-certificates build-essential && rm -rf /var/lib/apt/lists/*
RUN sh -c "$(curl -sSfL https://release.anza.xyz/v4.5.0/install)"
ENV PATH="/root/.local/share/solana/install/active_release/bin:${PATH}"
RUN curl -sSfL -o /usr/local/bin/anchor https://github.com/solana-foundation/anchor/releases/download/v1.0.2/anchor-1.0.2-x86_64-unknown-linux-gnu && chmod +x /usr/local/bin/anchor && anchor --version
RUN cargo install cargo-build-sbf --version 4.6.0 --locked
RUN cargo build-sbf --version
