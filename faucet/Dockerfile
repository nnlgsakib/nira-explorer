# Nira faucet: chainflag/eth-faucet (MIT) with a Nira page; see README.md.
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM golang:1.25-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=web /web/dist web/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /out/nira-faucet .

FROM alpine:3.22
RUN apk add --no-cache ca-certificates
COPY --from=build /out/nira-faucet /usr/local/bin/nira-faucet
USER 65534
EXPOSE 8080
ENTRYPOINT ["nira-faucet"]
