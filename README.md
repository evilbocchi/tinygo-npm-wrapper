# TinyGo NPM Wrapper

This is an NPM wrapper for [TinyGo](https://tinygo.org/), allowing you to install and run TinyGo using npm and npx.

## Installation

Install globally:

```bash
npm install -g tinygo-wrapper
```

Or install locally in your project:

```bash
npm install tinygo-wrapper
```

## Usage

Run TinyGo commands using npx:

```bash
npx tinygo version
npx tinygo build -o output.wasm main.go
```

The wrapper will automatically download the appropriate TinyGo binary for your platform and cache it in `~/.tinygo-cache`.

## Supported Platforms

- Linux (amd64)
- macOS (amd64, arm64)
- Windows (amd64)

## Version

The wrapper automatically downloads and uses the latest version of TinyGo available on GitHub.