#pragma once

#include "../../include.hpp"
#include "config.hpp"
#include "kuhn_cfr.hpp"
#include "kuhn_dcfr.hpp"
#include "kuhn_escfr.hpp"
#include "kuhn_random.hpp"
#include "kuhn_ev.hpp"
#include "kuhn_bluff.hpp"

KuhnStrategy_CFR cfr;
KuhnStrategy_DCFR dcfr;
KuhnStrategy_ESCFR escfr;
KuhnStrategy_Random ran;
KuhnStrategy_EV ev; 
KuhnStrategy_Bluff bluff; 

vector<const KuhnStrategy*> algos = {&cfr, &ran, &ev, &bluff, &escfr};

double Evaluate(const KuhnStrategy* a, const KuhnStrategy* b) { 
    double total = 0; 
    for(int i = 0; i < KuhnStrategy::C; i++) for(int j = 0; j < KuhnStrategy::C; j++) if(i != j) { 
        double w = i > j ? 1 : -1; 
        KuhnStrategy::Strategy a_first = a->GetStrategy(string{char(i + '0')});
        KuhnStrategy::Strategy a_second = a->GetStrategy(string{char(i + '0'), 'p', 'b'});
        KuhnStrategy::Strategy b_afterPass = b->GetStrategy(string{char(j + '0'), 'p'}); 
        KuhnStrategy::Strategy b_afterBet = b->GetStrategy(string{char(j + '0'), 'b'}); 
        total += 
            w * (a_first[0] * b_afterPass[0]) // pp 
            - (a_first[0] * b_afterPass[1] * a_second[0]) // pbp 
            + 2 * w * (a_first[0] * b_afterPass[1] * a_second[1]) // pbb
            + (a_first[1] * b_afterBet[0]) // bp
            + 2 * w * (a_first[1] * b_afterBet[1]); // bb
    }
    return total / (KuhnStrategy::C * (KuhnStrategy::C - 1)); 
}

void RoundRobin() { 
    ofstream file(dir + roundRobinFileName); 
    file << setprecision(17); file << "algo0,algo1,expected_payoff\n";
    for(int i = 0; i < int(algos.size()); i++)
        for(int j = 0; j < int(algos.size()); j++) 
            file << algos[i]->GetName() << ',' << algos[j]->GetName() << ',' << Evaluate(algos[i], algos[j]) << '\n';
}

void Elo() { 
    ifstream rrFile(dir + roundRobinFileName); 
    ofstream eloFile(dir + eloFileName); 
    eloFile << setprecision(17); eloFile << "algo,elo\n";

    map<string, double> elos; 
    const double k = log(10.0) / eloScale; 

    map<string, vector<pair<string, double>>> games; 

    {
        string z; getline(rrFile, z); 
        while(getline(rrFile, z)) { 
            stringstream zz(z); 
            string algo, op, ep; 
            getline(zz, algo, ','), getline(zz, op, ','), getline(zz, ep); 

            elos[algo] = elos[op] = initialElo; 
            if(algo != op) 
                games[algo].push_back({op, (stod(ep) + 2.0) / 4.0}),
                games[op].push_back({algo, 1.0 - ((stod(ep) + 2.0) / 4.0)}); 
        }
    }
    for(int i = 0; i < eloPasses; i++) { 
        double mx = 0.0; 
        for(auto &[algo, elo] : elos) { 
            double g = 0, m = 0; 
            for(auto &[op, score] : games[algo]) { 
                double p = 1.0 / (1.0 + pow(10.0, (elos.at(op) - elo) / eloScale)); 
                g += (score - p); 
                m += k * p * (1 - p); 
            }
            if(m <= 0) continue; 
            double step = clamp(g / m, -eloScale / 2, eloScale / 2); 
            double nElo = clamp(elo + step, -initialElo, 3 * initialElo); 
            mx = max(mx, abs(elo - nElo)), elo = nElo; 
        }
        if(mx < 1e-6) break; 
    }
    { 
        double shift = initialElo - accumulate(elos.begin(), elos.end(), 0.0, [](double acc, const auto &x) { return acc + x.second; }) / static_cast<int>(elos.size()); 
        for(auto &[algo, elo] : elos) elo += shift; 
    }
    for(const auto &[algo, elo] : elos) eloFile << algo << ',' << elo << '\n'; 
}