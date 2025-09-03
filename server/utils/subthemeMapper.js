const { DATA } = require("../instance");


async function createSubthemeMapping() {
    try {
        const header = new Headers();
        header.append("Cookie", DATA.COOKIE);
        const response = await fetch(DATA.URL + '/EngagementAnalyser/GetThemesAndSubThemes', {
            method: "POST",
            body: JSON.stringify({
                pbqBeYWPUn: DATA.CSRF,
                for_engagement: true
            }),
            headers: header
        });
        const data = await response.json();
        const themeData = data.find(theme => theme.id === 'a6849e1bdd96f4');
        // console.log("Theme data:", themeData);

        const questionSubthemeMap = {};

        if (themeData && themeData.sub_themes) {
            themeData.sub_themes.forEach(subtheme => {
                subtheme.questions?.forEach(question => {
                    // Create combined key from subtheme.id and question.id
                    const combinedKey = `${subtheme.id}_${question.id}`;
                    if (question.id) {
                        questionSubthemeMap[combinedKey] = {
                            subtheme_id: subtheme.id,
                            subtheme_name: subtheme.name,
                            question_type: question.question_type,
                            question_text: question.question
                        };
                    }
                });
            });
        }
        // console.log("Subtheme mapping created:", questionSubthemeMap);

        return questionSubthemeMap;
    } catch (error) {
        console.error("Error creating subtheme mapping:", error);
        throw new Error("Failed to create subtheme mapping");
    }
}

module.exports = {
    createSubthemeMapping
};
