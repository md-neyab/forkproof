# Feedback for Backblaze / Genblaze

Hey folks! We gathered this direct feedback while building Forkproof for the hackathon. Everything here comes from real development challenges we faced. 

We honestly think the core design of the SDK (Pipeline → Provider → provenance manifest) is awesome and exactly what's needed. We are sharing these points just to help smooth out the bumps for the next team!

## 1. The free tier is the top of the adoption funnel
As a developer, I want to build and test entirely on a free tier before ever touching my card for production. With Genblaze, that path doesn't really exist — NVIDIA NIM's free tier was congested throughout our build, Google's free tier for image output was quota-zero, and GMI Cloud required paid credits we couldn't get approved in time. If a developer can't comfortably build and test for free, they won't adopt the SDK during prototyping — and if they never adopt it in development, there's very little chance they'll ever choose it for production. The free tier isn't just a nice-to-have for hobbyists; it's the top of the adoption funnel.

To prove the SDK's extensibility worked despite these hurdles, we actually wrote two custom providers ourselves (since Genblaze doesn't have official adapters for them yet). We built a `GeminiFreeProvider`, which proved the interface is highly extensible, but hit the quota-zero wall. So for our live production app, we ended up building a custom Hugging Face provider to act as our reliable fallback when NVIDIA failed. 

**Our Suggestion:** A clear, documented list of "truly free" providers to use during prototyping would save developers a lot of trial-and-error time.

## 2. Model validation happens late in the pipeline
There's currently no upfront model validation before a full pipeline run — an invalid model name (like `flux1-schnell` instead of `flux.1-schnell`, or a model not in the catalog) only surfaces after a full round-trip attempt and failure. A quick catalog check or `validate-model` command would help. Finding out in milliseconds is way better than waiting for a full round-trip!

**Our Suggestion:** It would be super helpful to have a quick CLI command (like `genblaze validate-model <provider> <model>`) or a fast upfront check before `pipeline.invoke()` starts. 

## 3. The `timeout` parameter acts a bit unexpectedly
When we tried passing `timeout=300` into `Pipeline().step()`, we expected it to give the network more time. Instead, it was passed directly into the provider's payload, and the provider crashed with a `422 Extra inputs are not permitted` error. We eventually had to read the provider's source code to find out we needed to use specific arguments like `http_timeout`.

**Our Suggestion:** If `step()` could check its arguments against a known list and throw a clear error for unsupported ones, that would be amazing. Alternatively, just mentioning the specific timeout settings in the main `Pipeline` documentation would do the trick!

## 4. `PipelineResult` behavior doesn't exactly match the docs
We hit a couple of bumps trying to read the final pipeline result:
- The docs suggested using `result.steps`, but we actually needed to use `result.succeeded_steps()`. It's also a method, not a normal property!
- There isn't a simple `result.status` flag to check if things went well. We had to figure out success by checking if `succeeded_steps()` was empty or not.

**Our Suggestion:** Making the `PipelineResult` object a bit simpler to read (like adding a top-level `status` property) would save developers a good chunk of debugging time.

## 5. A fake "Mock" mode would speed things up massively
During early development, every single test run took real time (waiting on the AI providers) and sometimes hit rate limits. When we are just trying to build our database logic or UI, we don't really need a real image generated every time.

**Our Suggestion:** Having a fake provider mode like `Provider(mock=True)` that instantly returns a dummy image and manifest would be a game-changer. It would let developers build and test their whole app flow super fast, for free, before turning on the real AI for final testing.

## 6. Provider-level timeout parameters don't reliably bound execution time
We explicitly configured `NvidiaImageProvider(http_timeout=40.0, nvcf_timeout=40.0)` expecting the call to be cut off at 40 seconds. Measured, real behavior: the call took 81 seconds before failing — roughly double the configured limit. We only achieved a reliable 40-second cutoff by wrapping the entire call ourselves in `asyncio.wait_for(timeout=40.0)` at the application level, bypassing the SDK's own timeout configuration entirely. We verified this with a before/after timing test (exact measured: 40.01s after our fix vs. 81s+ before it).

**Our Suggestion:** Either make these constructor timeout parameters genuinely bound total operation time (including any internal polling/retry), or document clearly that they don't, and that callers need to enforce their own outer timeout.

---

Again, we love the overall design of the SDK! Building Forkproof was a lot of fun once we figured out these small details. We hope this feedback helps make Genblaze even better!