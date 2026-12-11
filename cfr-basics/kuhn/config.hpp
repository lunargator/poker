#pragma once

const string dir = "public/data/cfr-basics/kuhn/";
const string roundRobinFileName = "round-robin.csv"; 
const string eloFileName = "elo.csv"; 
const string exploitFileName = "exploit.csv"; 

const int trainRounds = 10'000'000;

const int evalRounds = 10'000; 

const int seed = 1984;

const double initialElo = 1500;
const double eloScale = 400;
const int eloPasses = 500;
