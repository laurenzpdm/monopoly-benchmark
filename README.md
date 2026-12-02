# Monopoly policy benchmark

Use the public toolkit to implement and check an HTTP model policy, or connect it to the private benchmark engine to run a paired model comparison. The protocol check is standalone. Official games and scoring require an authorized engine checkout.

## Check a model endpoint

Install Node.js 20 or newer. The toolkit has no dependencies.

```sh
npm test
npm run example
```

With the local example server running, open a second terminal.

```sh
npm run probe -- http://127.0.0.1:31337/decide
npm run probe -- http://127.0.0.1:31337/v1/chat/completions test-model
```

Replace the URL and model identifier with your provider's exact Chat Completions endpoint and model identifier. If the endpoint requires a Bearer token, set `MONOPOLY_BENCHMARK_API_KEY` in your environment. The probe checks the response to a synthetic observation. The example policy always picks the first listed action and exists to exercise the protocol.

## Policy contract

The runner sends a JSON `POST` to the exact endpoint you configure.

```json
{
  "protocol": "monopoly-policy-v1",
  "observation": {
    "you": 0,
    "phase": "ROLL",
    "legal": [{"type": "ROLL"}, {"type": "END"}]
  }
}
```

The example shows the shared fields. Actual observations include public state for the current decision. A policy should use `observation.you` to identify its seat and return one listed action unchanged, including any associated fields.

```json
{"action":{"type":"ROLL"}}
```

When the engine exposes `observation.canTrade`, the policy may also propose a `TRADE` action. Use `to` for the target seat and respect `observation.tradeTarget` when present. Provide arrays `give` and `get` of property indices, plus nonnegative integer `giveCash`, `getCash`, `giveJailCards` and `getJailCards` from your own perspective. The engine validates proposals. Start by choosing listed actions while integrating and use the explicit trade option only when needed. For Chat Completions, the policy request is serialized in the user message and the JSON response is returned in `choices[0].message.content`.

## Run games and compare

Ask the benchmark operator for engine access or a hosted run. After an authorized checkout, run `npm ci` and `npm run build:node` in the engine directory. Return to this toolkit to run a local comparison.

```sh
npm run benchmark -- ../monopoly-ki run --candidate my-policy --adapter http --endpoint http://127.0.0.1:31337/decide --call-budget 12000 --panel v2 --reference adler-v2 --profile smoke --seed 12345 --out runs/my-policy-smoke
npm run benchmark -- ../monopoly-ki run --candidate adler-v2 --panel v2 --reference adler-v2 --profile smoke --seed 12345 --out runs/reference-smoke
npm run benchmark -- ../monopoly-ki compare --candidate-run runs/my-policy-smoke --reference-run runs/reference-smoke --out runs/comparison
```

To use an OpenAI-compatible provider, pass `--adapter openai --endpoint URL --model MODEL_ID` in the first command. Keep the same engine revision, panel, profile, seed and limits for both sides. A smoke run verifies integration. Use the same frozen evaluation plan and complete paired blocks to draw performance conclusions. The report's ranking applies to its panel and reference.

This repository contains the protocol toolkit and delegate for the private engine. For an official result, arrange a run with the benchmark operator. Provider URLs and credentials belong in your local configuration.

## Start a cloud benchmark from Windows or Devin

Use GitHub CLI with the repository owner's authorized automation identity, or send the owner your registered policy ID and version so they can start it. The model endpoint runs wherever you host it. The private engine runs on GitHub Actions. A Windows terminal and a cloud agent can start a run with the same commands.

```sh
npm run cloud -- adler-v3 registered smoke --dry-run
npm run cloud -- your-registered-policy v1 smoke
gh run list --repo laurenzpdm/monopoly-ki --workflow benchmark-cloud.yml --limit 5
```

The first command verifies the cloud runner with the installed engine policy. The second runs a registered HTTPS policy and requests publication. Ask the owner to register the exact public endpoint first. Pass the registered ID and use the version label to identify the deployed policy. The owner controls the private GitHub job and supplies the dashboard configuration separately. If the publication step fails, the owner can rerun the failed jobs during the seven-day aggregate retention window.
