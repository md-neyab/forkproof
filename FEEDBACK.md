# Feedback for Backblaze / Genblaze

Hey folks! We gathered this direct feedback while building Forkproof for the hackathon. Everything here comes from real development challenges we faced. 

We honestly think the core design of the SDK (Pipeline → Provider → provenance manifest) is awesome and exactly what's needed. We are sharing these points just to help smooth out the bumps for the next team!

## 1. Free-tier provider options are a bit hit-or-miss
Out of the many providers Genblaze supports, we found that only **NVIDIA NIM** really offered a free, no-credit-card path for getting started. But because it's free, it was often congested and timed out during our testing. 

Because of this, we decided to test the SDK's extensibility. We actually built our own custom `GeminiFreeProvider` (since Genblaze didn't have one) just to see if we could. The integration worked perfectly, proving the SDK is super extensible! However, Gemini's free tier quota ended up hitting limits too. So, for production, we ultimately built a fallback system that switches to **Hugging Face** if NVIDIA fails. 

**Our Suggestion:** A clear, documented list of "truly free" providers to use during prototyping would save developers a lot of trial-and-error time.

## 2. Model names crash late in the process
We ran into an issue where if we used a slightly wrong model name (like `flux1-schnell` instead of `flux.1-schnell`, or a model not in the NVIDIA catalog), the app wouldn't fail until the very end of the pipeline run. It gave us a 500 error after we already waited.

**Our Suggestion:** It would be super helpful to have a quick CLI command (like `genblaze validate-model <provider> <model>`) or a fast upfront check before `pipeline.invoke()` starts. Finding out in milliseconds is way better than waiting for a full round-trip!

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

---

Again, we love the overall design of the SDK! Building Forkproof was a lot of fun once we figured out these small details. We hope this feedback helps make Genblaze even better!