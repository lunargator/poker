#include "../../include.hpp"
#include "rps_strategy.hpp"

const int numRounds = 1'000; 
const int collectRounds = 10; 
const int seed = 1984; 
const string dir = "public/data/cfr-basics/rps/";

struct Algo { string name; string filename; array<double, RockPaperScissorsStrategy::N> strategy; bool learn; };

array<Algo, 4> algos = {{
    {"Et Tu, Brute?", "et-tu-brute.csv", {1, 1, 1}, true},
    {"Rock Only", "rock-only.csv", {1, 0, 0}, false},
    {"Fixed Towards Scissors", "fixed-towards-scissors.csv", {0.2, 0.3, 0.5}, false},
    {"Optimal", "optimal.csv", {1, 1, 1}, false}
}};

void train(RockPaperScissorsStrategy A, RockPaperScissorsStrategy B, const int numRounds, const int collectRounds, const string &filename) { 
    ofstream file(filename); 
    if(!file) { throw runtime_error("Error opening file: " + filename); } 
    file << setprecision(17); 
    file << "iteration,rock,paper,scissors,"
         << "avg_rock,avg_paper,avg_scissors\n";

    for(int i = 0; i < numRounds; i++) { 
        int actionA = A.GetAction(), actionB = B.GetAction(); 
        A.Update(actionA, actionB); 
        B.Update(actionB, actionA); 
        if(i < collectRounds || (i + 1) % collectRounds == 0 || numRounds - i <= collectRounds) { 
            file << i + 1; 
            for(auto &u : A.GetStrategy()) file << ',' << u;
            for(auto &u : A.GetAvgStrategy()) file << ',' << u;
            file << '\n'; 
        }
    }
}

int main() { 
    filesystem::create_directories(dir);

    mt19937 seedGenerator(seed);

    json metadata;
    metadata["algorithm"] = "Regret Matching";
    metadata["numRounds"] = numRounds;
    metadata["collectRounds"] = collectRounds;
    metadata["seed"] = seed; 
    metadata["experiments"] = json::array();

    for(auto &algo : algos) {
        auto seedA = seedGenerator(), seedB = seedGenerator();
        train(RockPaperScissorsStrategy({1, 1, 1}, true, seedA), RockPaperScissorsStrategy(algo.strategy, algo.learn, seedB), 
            numRounds, collectRounds, dir + algo.filename);

        metadata["experiments"].push_back({
            {"name", algo.name},
            {"filename", algo.filename},
            {"strategy", RockPaperScissorsStrategy::Normalize(algo.strategy)},
            {"learn", algo.learn}
        });
    }

    ofstream file(dir + "metadata.json");
    file << metadata.dump(4) << '\n';
}