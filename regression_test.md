# Forkproof: Full Manual Regression Test Guide

This guide ensures all 10 phases of the Forkproof application are functioning correctly end-to-end. Follow these steps meticulously.

## 1. Authentication & Onboarding
1. **Sign Up**: Navigate to the Landing Page. Click "Start Tracking". Create a new user account (e.g., `qa_tester@example.com`). Verify that client-side validation works (passwords must match, >=6 chars).
2. **Login**: Signup ke turant baad automatically logged-in ho jaana chahiye aur `/dashboard` pe redirect hona chahiye — koi email confirmation step nahi hai (jaisa PRD §3.2 mein design kiya gaya tha).

## 2. Workspace & Projects
4. **Project Creation**: In the Navbar, click the Project dropdown and select "Create Project". Name it "QA Project Alpha".
5. **Active Project**: Verify that the Navbar now displays "QA Project Alpha" as the active project.
6. **Project Switching**: Create another project "QA Project Beta". Switch back and forth between Alpha and Beta using the dropdown. Ensure the Dashboard UI completely clears (spinner appears) and reloads cleanly without flashing old data.

## 3. Canon Vault (Rules & References)
7. **Create Canon**: Navigate to **Canon Vault**.
   - Input strict text rules (e.g., "A futuristic cyberpunk car with neon green wheels").
   - Drag and drop 1-3 reference images.
   - Click "Lock Canon".
8. **Verification**: Verify the new Canon card appears with a timestamp.
9. **Ownership Test**: (Optional) Attempt to delete the Canon from a different account (via API). Should fail with 403.
10. **Delete Canon**: Use the UI to delete a Canon. Confirm the red modal appears, and upon confirming, the Canon disappears from the list.

## 4. Generation & QA Flow
11. **Generate Draft**: Navigate back to **Dashboard**.
    - Select a Canon from the dropdown (or Default Universe).
    - Enter a Prompt: "A cyberpunk car drifting in the rain."
    - Select Model: Try "Model: Auto (Recommended)".
    - Click Generate.
12. **Provider Fallback Test**: Temporarily `.env` mein `NVIDIA_NIM_API_KEY` ka ek character badal do (galat kar do), backend restart karo, ek generation try karo — confirm karo automatically Hugging Face se image aati hai (Provider field check karo). Test ke baad NVIDIA key WAPAS sahi kar do aur backend restart karo.
13. **Canon QA Retry Test**: Jaanbojh kar canon violate karke prompt likho. Dekho ki QA retry genuinely trigger hota hai aur prompt-rewrite hoke second attempt complete hota hai, jaisa humne pehle live test kiya tha.
14. **Result**: The final draft image should appear in the feed with status `DRAFT`.

## 5. Review & Approval
15. **Commit Detail**: Click on the newly generated draft image to open the Commit Detail view.
16. **Status Verification**: Ensure the badge says "DRAFT" (gray).
17. **Approve Commit**: Click the "Approve & Lock" button. Wait for the process to complete.
18. **Status Update**: Verify the badge changes to "APPROVED" (green) and a "Manifest Hash" is now visible.
19. **Manifest Hash & Object Lock Verification Check**: Check the provided Manifest Hash. Optionally, verify in the B2 dashboard that the file now has Object Lock enabled for 30 days.

## 6. Lineage Graph
20. **Graph Navigation**: Navbar se Lineage Graph pe jaao, apna commit dhoondo.
21. **DAG Visualization**: Verify the node appears in the graph. 
22. **Iterative Generation**: Fork click karo, Dashboard pe generate karo, WAPAS Graph pe jaao, 'Refresh' button dabao, naya node dikhna chahiye.

## 7. Public Link & Expiry
23. **Generate Public Link**: In the Commit Detail view of an approved commit, click "Copy Share Link".
24. **Verify Access**: Open the provided link in an Incognito window. Verify the image and metadata are visible without being logged in.
25. **Verify Persistence**: Wait 65 minutes (ya manually presigned-URL expiry test karo), phir dobara `/verify/:id` page load karo. Confirm karo page abhi bhi PERFECT kaam karta hai (image dikhti hai, koi 404/410 nahi) — kyunki backend har request pe FRESH presigned URL generate karta hai. Ye humara core promise hai: verification page kabhi expire nahi hota.

---
**End of Regression Test.** If all steps pass, the core Hackathon deliverable is stable and ready for submission.
